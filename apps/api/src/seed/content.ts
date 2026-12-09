import type { Transaction } from 'kysely';
import type { QuizToScore } from '../modules/assessment/scoring.js';
import { hashPassword } from '../modules/auth/password.js';
import { isWithinVideo } from '../modules/content/policies.js';
import { videoKey } from '../modules/media/policies.js';
import type { ProbeProcessor } from '../modules/media/probe.processor.js';
import type { DB } from '../shared/db/types.js';
import { newId } from '../shared/db/uuid.js';
import { SEED_COURSES, SEED_USERS, type SeedQuiz } from './story.js';

export interface VideoUpload {
  id: string;
  storageKey: string;
  clip: string;
}

export interface SeededVideo {
  id: string;
  durationSeconds: number;
  quizzes: { id: string; atSecond: number }[];
}

export interface SeededContent {
  users: Map<string, string>;
  courses: Map<string, string>;
  videos: Map<string, SeededVideo>;
  quizzes: Map<string, { id: string; quiz: QuizToScore }>;
}

type Trx = Transaction<DB>;

// Ids and storage keys are drawn first, so the files can be uploaded before the transaction opens.
export function videoUploads(): Map<string, VideoUpload> {
  const videos = SEED_COURSES.flatMap((c) => c.chapters.flatMap((ch) => ch.videos));
  return new Map(
    videos.map((v) => {
      const id = newId();
      return [v.key, { id, storageKey: videoKey(id, newId()), clip: v.clip }];
    }),
  );
}

export async function insertUsers(trx: Trx): Promise<Map<string, string>> {
  const users = new Map<string, string>();
  for (const user of SEED_USERS) {
    const id = newId();
    const passwordHash = await hashPassword(user.password);
    await trx
      .insertInto('users')
      .values({ id, email: user.email, name: user.name, role: user.role, passwordHash })
      .execute();
    users.set(user.key, id);
  }
  return users;
}

// Videos go in as `processing` and the real probe job reads their duration (R-MD-03).
export async function insertCourses(
  trx: Trx,
  uploads: Map<string, VideoUpload>,
  probe: ProbeProcessor,
  publishedAt: Date,
): Promise<Omit<SeededContent, 'users'>> {
  const content: Omit<SeededContent, 'users'> = {
    courses: new Map(),
    videos: new Map(),
    quizzes: new Map(),
  };
  for (const course of SEED_COURSES) {
    const courseId = newId();
    const published = course.status === 'published';
    await trx
      .insertInto('courses')
      .values({
        id: courseId,
        title: course.title,
        description: course.description,
        status: course.status,
        publishedAt: published ? publishedAt : null,
      })
      .execute();
    content.courses.set(course.key, courseId);
    for (const [chapterPosition, chapter] of course.chapters.entries()) {
      const chapterId = newId();
      await trx
        .insertInto('chapters')
        .values({ id: chapterId, courseId, position: chapterPosition, title: chapter.title })
        .execute();
      for (const [position, video] of chapter.videos.entries()) {
        const upload = uploads.get(video.key);
        if (!upload) throw new Error(`No upload for video ${video.key}`);
        const durationSeconds = await insertVideo(
          trx,
          probe,
          chapterId,
          position,
          video.title,
          upload,
        );
        const seeded: SeededVideo = { id: upload.id, durationSeconds, quizzes: [] };
        if (video.quiz) {
          const { atSecond } = video.quiz;
          if (!isWithinVideo(atSecond, durationSeconds))
            throw new Error(`Quiz ${video.quiz.key} is past the video end`);
          const id = await insertQuiz(trx, content.quizzes, chapterId, video.quiz, {
            videoId: upload.id,
            atSecond,
          });
          seeded.quizzes.push({ id, atSecond });
        }
        content.videos.set(video.key, seeded);
      }
      if (chapter.endQuiz) await insertQuiz(trx, content.quizzes, chapterId, chapter.endQuiz, null);
    }
  }
  return content;
}

async function insertVideo(
  trx: Trx,
  probe: ProbeProcessor,
  chapterId: string,
  position: number,
  title: string,
  upload: VideoUpload,
): Promise<number> {
  await trx
    .insertInto('videos')
    .values({
      id: upload.id,
      chapterId,
      position,
      title,
      status: 'processing',
      storageKey: upload.storageKey,
    })
    .execute();
  await probe.run(upload.id);
  const video = await trx
    .selectFrom('videos')
    .select(['status', 'durationSeconds', 'failureReason'])
    .where('id', '=', upload.id)
    .executeTakeFirstOrThrow();
  if (video.status !== 'ready' || video.durationSeconds === null) {
    throw new Error(`Seed video ${title} is not ready: ${video.failureReason ?? video.status}`);
  }
  return video.durationSeconds;
}

async function insertQuiz(
  trx: Trx,
  quizzes: SeededContent['quizzes'],
  chapterId: string,
  quiz: SeedQuiz,
  inVideo: { videoId: string; atSecond: number } | null,
): Promise<string> {
  const id = newId();
  await trx
    .insertInto('quizzes')
    .values({
      id,
      chapterId,
      title: quiz.title,
      passScore: quiz.passScore,
      required: quiz.required,
      placement: inVideo ? 'in_video' : 'chapter_end',
      videoId: inVideo?.videoId ?? null,
      atSecond: inVideo?.atSecond ?? null,
    })
    .execute();
  const questions: QuizToScore['questions'][number][] = [];
  for (const [position, question] of quiz.questions.entries()) {
    const questionId = newId();
    await trx
      .insertInto('questions')
      .values({ id: questionId, quizId: id, position, prompt: question.prompt })
      .execute();
    const options = question.options.map((o, i) => ({
      id: newId(),
      questionId,
      position: i,
      label: o.label,
      isCorrect: o.correct === true,
    }));
    await trx.insertInto('options').values(options).execute();
    questions.push({ id: questionId, prompt: question.prompt, options });
  }
  quizzes.set(quiz.key, {
    id,
    quiz: { title: quiz.title, passScore: quiz.passScore, required: quiz.required, questions },
  });
  return id;
}
