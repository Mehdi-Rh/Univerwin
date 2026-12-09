import type { zAdminCourse } from '@univerwin/contracts/zod';
import { sql } from 'kysely';
import type { z } from 'zod';
import type { Database } from '../../shared/db/db.js';
import { AppError } from '../../shared/errors/app-error.js';
import {
  liveChapters,
  liveCourses,
  liveOptions,
  liveQuestions,
  liveQuizzes,
  liveVideos,
} from '../../shared/live/live-content.js';

export type AdminCourse = z.infer<typeof zAdminCourse>;
export type AdminChapter = AdminCourse['chapters'][number];
export type AdminVideo = AdminChapter['videos'][number];
type AdminQuiz = AdminChapter['quizzes'][number];

export const courseNotFound = () => new AppError('course_not_found', 404);

// Course-level writes (create, reorder) take this lock so two of them never pick the same positions.
export async function lockCourse(trx: Database, courseId: string): Promise<void> {
  const course = await liveCourses(trx)
    .select('id')
    .where('id', '=', courseId)
    .forUpdate()
    .executeTakeFirst();
  if (!course) throw courseNotFound();
}

// 06a reorder: positions go negative first, then final, so the unique index never sees a duplicate.
export function negativePosition(ids: string[]) {
  return sql<number>`-array_position(${ids}::uuid[], id)`;
}

export function finalPosition(ids: string[]) {
  return sql<number>`array_position(${ids}::uuid[], id) - 1`;
}

export const videoColumns = [
  'videos.id',
  'videos.chapterId',
  'videos.title',
  'videos.status',
  'videos.durationSeconds',
  'videos.sizeBytes',
  'videos.failureReason',
] as const;

export function toAdminVideo<T extends { status: string }>(video: T) {
  return { ...video, status: video.status as AdminVideo['status'] };
}

// The builder tree in display order; options carry isCorrect (admin model only).
export async function courseChapters(db: Database, courseId: string): Promise<AdminChapter[]> {
  const [chapters, videos, quizzes, questions, options] = await Promise.all([
    liveChapters(db)
      .select(['chapters.id', 'chapters.title'])
      .where('chapters.courseId', '=', courseId)
      .orderBy('chapters.position')
      .execute(),
    liveVideos(db)
      .select(videoColumns)
      .where('chapters.courseId', '=', courseId)
      .orderBy('videos.position')
      .execute(),
    liveQuizzes(db)
      .select([
        'quizzes.id',
        'quizzes.chapterId',
        'quizzes.title',
        'quizzes.placement',
        'quizzes.videoId',
        'quizzes.atSecond',
        'quizzes.passScore',
        'quizzes.required',
      ])
      .where('chapters.courseId', '=', courseId)
      .orderBy('videos.position', (ob) => ob.asc().nullsLast())
      .orderBy('quizzes.atSecond')
      .execute(),
    liveQuestions(db)
      .select(['questions.id', 'questions.quizId', 'questions.prompt'])
      .where('chapters.courseId', '=', courseId)
      .orderBy('questions.position')
      .execute(),
    liveOptions(db)
      .select(['options.id', 'options.questionId', 'options.label', 'options.isCorrect'])
      .where('chapters.courseId', '=', courseId)
      .orderBy('options.position')
      .execute(),
  ]);
  const optionsOf = (questionId: string) =>
    options
      .filter((option) => option.questionId === questionId)
      .map(({ id, label, isCorrect }) => ({ id, label, isCorrect }));
  const questionsOf = (quizId: string) =>
    questions
      .filter((question) => question.quizId === quizId)
      .map(({ id, prompt }) => ({ id, prompt, options: optionsOf(id) }));
  return chapters.map((chapter) => ({
    ...chapter,
    videos: videos.filter((video) => video.chapterId === chapter.id).map(toAdminVideo),
    quizzes: quizzes
      .filter((quiz) => quiz.chapterId === chapter.id)
      .map((quiz) => ({
        ...quiz,
        placement: quiz.placement as AdminQuiz['placement'],
        questions: questionsOf(quiz.id),
      })),
  }));
}
