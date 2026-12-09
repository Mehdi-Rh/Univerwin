import { randomBytes } from 'node:crypto';
import type { Insertable, Selectable } from 'kysely';
import type { Database } from '../src/shared/db/db.js';
import type {
  Certificates,
  Chapters,
  Courses,
  Enrollments,
  Options,
  Questions,
  QuizAttempts,
  Quizzes,
  Users,
  VideoProgress,
  Videos,
} from '../src/shared/db/types.js';
import { newId } from '../src/shared/db/uuid.js';

// R-TS-05: builders that insert real rows with UUIDv7 ids and unique values.

export type User = Selectable<Users>;
export type Course = Selectable<Courses>;
export type Chapter = Selectable<Chapters>;
export type Video = Selectable<Videos>;
export type Option = Selectable<Options>;
export type Question = Selectable<Questions> & { options: Option[] };
export type Quiz = Selectable<Quizzes> & { questions: Question[] };
export type Enrollment = Selectable<Enrollments>;
export type Role = 'admin' | 'learner';

type Overrides<T> = Partial<Insertable<T>>;

export interface QuestionSpec {
  prompt?: string;
  options?: { label: string; isCorrect: boolean }[];
}

export interface VideoSpec extends Overrides<Videos> {
  quizzesAt?: number[];
}

export interface ChapterSpec extends Overrides<Chapters> {
  videos?: VideoSpec[];
  endQuiz?: boolean;
}

export interface TreeSpec extends Overrides<Courses> {
  chapters?: ChapterSpec[];
}

export interface CourseTree {
  course: Course;
  chapters: (Chapter & { videos: (Video & { quizzes: Quiz[] })[]; endQuiz: Quiz | null })[];
}

export const TEST_PASSWORD = 'correct horse battery staple';
// Its scrypt hash, stored on every factory user so loginAs can log in; password.spec.ts checks it.
export const TEST_PASSWORD_HASH =
  'scrypt$1ACp-GI1goGE0t3i4LsG4A$9qPhAJIBrqUFD6bryNYvKe7sG6QDCWgzY2BdrYU2TVXrS53Ot18id8qx4FIu7tlEq3LFTEVMKdhuAvOjF0Qzuw';

const base32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function certificateCode(): string {
  return Array.from(randomBytes(12), (byte) => base32[byte % 32]).join('');
}

export function factories(db: Database) {
  async function nextPosition(
    table: 'chapters' | 'videos' | 'questions' | 'options',
    parent: 'courseId' | 'chapterId' | 'quizId' | 'questionId',
    parentId: string,
  ): Promise<number> {
    const row = await db
      .selectFrom(table)
      .select((eb) => eb.fn.coalesce(eb.fn.max('position'), eb.val(-1)).as('last'))
      .where(parent, '=', parentId)
      .executeTakeFirstOrThrow();
    return Number(row.last) + 1;
  }

  async function user(o: Overrides<Users> = {}): Promise<User> {
    const id = newId();
    return db
      .insertInto('users')
      .values({
        id,
        email: `user-${id}@test.local`,
        name: 'Test User',
        passwordHash: TEST_PASSWORD_HASH,
        role: 'learner',
        ...o,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async function course(o: Overrides<Courses> = {}): Promise<Course> {
    const status = o.status ?? 'published';
    return db
      .insertInto('courses')
      .values({
        id: newId(),
        title: 'Test course',
        description: 'A course made by a test factory.',
        status,
        publishedAt: status === 'draft' ? null : new Date(),
        ...o,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async function chapter(courseId: string, o: Overrides<Chapters> = {}): Promise<Chapter> {
    return db
      .insertInto('chapters')
      .values({
        id: newId(),
        courseId,
        title: 'Test chapter',
        position: await nextPosition('chapters', 'courseId', courseId),
        ...o,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  // A ready 60 s video unless told otherwise.
  async function video(chapterId: string, o: Overrides<Videos> = {}): Promise<Video> {
    const id = newId();
    return db
      .insertInto('videos')
      .values({
        id,
        chapterId,
        title: 'Test video',
        position: await nextPosition('videos', 'chapterId', chapterId),
        status: 'ready',
        storageKey: `videos/${id}.mp4`,
        durationSeconds: 60,
        sizeBytes: 1_000_000,
        ...o,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async function question(quizId: string, spec: QuestionSpec = {}): Promise<Question> {
    const row = await db
      .insertInto('questions')
      .values({
        id: newId(),
        quizId,
        prompt: spec.prompt ?? 'Test question?',
        position: await nextPosition('questions', 'quizId', quizId),
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    const specs = spec.options ?? [
      { label: 'Right', isCorrect: true },
      { label: 'Wrong', isCorrect: false },
    ];
    const options = await db
      .insertInto('options')
      .values(specs.map((s, position) => ({ id: newId(), questionId: row.id, position, ...s })))
      .returningAll()
      .execute();
    return { ...row, options };
  }

  // A chapter-end quiz unless videoId/atSecond are given; one question with two options.
  async function quiz(
    chapterId: string,
    o: Overrides<Quizzes> = {},
    questions: QuestionSpec[] = [{}],
  ): Promise<Quiz> {
    const row = await db
      .insertInto('quizzes')
      .values({
        id: newId(),
        chapterId,
        title: 'Test quiz',
        placement: o.videoId ? 'in_video' : 'chapter_end',
        passScore: 70,
        required: true,
        ...o,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    const created: Question[] = [];
    for (const spec of questions) created.push(await question(row.id, spec));
    return { ...row, questions: created };
  }

  async function courseTree(spec: TreeSpec = {}): Promise<CourseTree> {
    const { chapters: chapterSpecs = [{ videos: [{ quizzesAt: [30] }], endQuiz: true }], ...o } =
      spec;
    const created: CourseTree = { course: await course(o), chapters: [] };
    for (const { videos = [{}], endQuiz = false, ...chapterFields } of chapterSpecs) {
      const ch = await chapter(created.course.id, chapterFields);
      const videoRows: CourseTree['chapters'][number]['videos'] = [];
      for (const { quizzesAt = [], ...videoFields } of videos) {
        const v = await video(ch.id, videoFields);
        const quizzes: Quiz[] = [];
        for (const atSecond of quizzesAt) {
          quizzes.push(await quiz(ch.id, { videoId: v.id, atSecond }));
        }
        videoRows.push({ ...v, quizzes });
      }
      created.chapters.push({
        ...ch,
        videos: videoRows,
        endQuiz: endQuiz ? await quiz(ch.id) : null,
      });
    }
    return created;
  }

  async function enrollment(
    userId: string,
    courseId: string,
    o: Overrides<Enrollments> = {},
  ): Promise<Enrollment> {
    return db
      .insertInto('enrollments')
      .values({ id: newId(), userId, courseId, ...o })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async function progress(
    enrollmentId: string,
    videoId: string,
    o: Overrides<VideoProgress> = {},
  ): Promise<Selectable<VideoProgress>> {
    return db
      .insertInto('videoProgress')
      .values({ id: newId(), enrollmentId, videoId, ...o })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  // Snapshot follows 06a; every answer is right unless the overrides say otherwise.
  async function attempt(
    enrollmentId: string,
    quiz: Quiz,
    o: Overrides<QuizAttempts> = {},
  ): Promise<Selectable<QuizAttempts>> {
    const submittedAt = new Date();
    const snapshot = {
      quizTitle: quiz.title,
      passScore: quiz.passScore,
      required: quiz.required,
      questions: quiz.questions.map((q) => ({
        questionId: q.id,
        prompt: q.prompt,
        options: q.options.map((opt) => ({
          optionId: opt.id,
          label: opt.label,
          isCorrect: opt.isCorrect,
        })),
        selectedOptionIds: q.options.filter((opt) => opt.isCorrect).map((opt) => opt.id),
        correct: true,
      })),
    };
    return db
      .insertInto('quizAttempts')
      .values({
        id: newId(),
        enrollmentId,
        quizId: quiz.id,
        score: 100,
        passed: true,
        snapshot: JSON.stringify(snapshot),
        startedAt: new Date(submittedAt.getTime() - 60_000),
        submittedAt,
        ...o,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async function certificate(
    enrollmentId: string,
    o: Overrides<Certificates> = {},
  ): Promise<Selectable<Certificates>> {
    return db
      .insertInto('certificates')
      .values({ id: newId(), enrollmentId, code: certificateCode(), ...o })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  return {
    user,
    course,
    chapter,
    video,
    quiz,
    question,
    courseTree,
    enrollment,
    progress,
    attempt,
    certificate,
  };
}

export type Factories = ReturnType<typeof factories>;
