import type { Kysely } from 'kysely';
import type { DB } from '../../shared/db/types.js';
import { AppError } from '../../shared/errors/app-error.js';
import {
  liveOptions,
  liveQuestions,
  liveQuizzes,
  liveVideos,
} from '../../shared/live/live-content.js';
import { isQuizLocked, quizRefusal } from './policies.js';
import { best, type QuizToScore } from './scoring.js';

export interface OpenQuiz {
  id: string;
  title: string;
  placement: 'in_video' | 'chapter_end';
  videoId: string | null;
  atSecond: number | null;
  required: boolean;
  passScore: number;
  enrollmentId: string;
}

type LiveQuestion = QuizToScore['questions'][number];

/** A live quiz of a course this learner is enrolled in, and not locked; the enrolment comes from the quiz's own course. */
export async function openQuiz(db: Kysely<DB>, userId: string, quizId: string): Promise<OpenQuiz> {
  const row = await liveQuizzes(db)
    .leftJoin('enrollments', (join) =>
      join.onRef('enrollments.courseId', '=', 'courses.id').on('enrollments.userId', '=', userId),
    )
    .select([
      'quizzes.id',
      'quizzes.title',
      'quizzes.placement',
      'quizzes.videoId',
      'quizzes.atSecond',
      'quizzes.required',
      'quizzes.passScore',
      'quizzes.chapterId',
      'courses.status',
      'courses.deletedAt',
      'enrollments.id as enrollmentId',
    ])
    .where('quizzes.id', '=', quizId)
    // A-14: a quiz on a video that is not ready is not part of the learner's course yet.
    .where((eb) => eb.or([eb('quizzes.videoId', 'is', null), eb('videos.status', '=', 'ready')]))
    .executeTakeFirst();
  const enrollment = row?.enrollmentId ? { id: row.enrollmentId } : null;
  const refusal = quizRefusal(row, enrollment);
  if (refusal === 'quiz_not_found') throw new AppError(refusal, 404);
  if (refusal === 'not_enrolled' || !row || !enrollment) throw new AppError('not_enrolled', 403);
  if (isQuizLocked(row.placement, await chapterVideosCompleted(db, enrollment.id, row.chapterId))) {
    throw new AppError('quiz_locked', 409);
  }
  return {
    id: row.id,
    title: row.title,
    placement: row.placement === 'in_video' ? 'in_video' : 'chapter_end',
    videoId: row.videoId,
    atSecond: row.atSecond,
    required: row.required,
    passScore: row.passScore,
    enrollmentId: enrollment.id,
  };
}

async function chapterVideosCompleted(
  db: Kysely<DB>,
  enrollmentId: string,
  chapterId: string,
): Promise<boolean[]> {
  const rows = await liveVideos(db)
    .leftJoin('videoProgress', (join) =>
      join
        .onRef('videoProgress.videoId', '=', 'videos.id')
        .on('videoProgress.enrollmentId', '=', enrollmentId),
    )
    .select('videoProgress.completedAt')
    .where('videos.chapterId', '=', chapterId)
    .where('videos.status', '=', 'ready')
    .execute();
  return rows.map((row) => row.completedAt !== null);
}

/** Live questions and options in order, with correctness: for scoring only, never sent as is (R-AU-05). */
export async function quizQuestions(db: Kysely<DB>, quizId: string): Promise<LiveQuestion[]> {
  const questions = await liveQuestions(db)
    .select(['questions.id', 'questions.prompt'])
    .where('questions.quizId', '=', quizId)
    .orderBy('questions.position')
    .execute();
  if (questions.length === 0) return [];
  const options = await liveOptions(db)
    .select(['options.id', 'options.questionId', 'options.label', 'options.isCorrect'])
    .where(
      'options.questionId',
      'in',
      questions.map((q) => q.id),
    )
    .orderBy('options.position')
    .execute();
  return questions.map((question) => ({
    ...question,
    options: options
      .filter((option) => option.questionId === question.id)
      .map(({ id, label, isCorrect }) => ({ id, label, isCorrect })),
  }));
}

/** A-24: this learner's best score and pass on the quiz, over every attempt. */
export async function quizResult(
  db: Kysely<DB>,
  enrollmentId: string,
  quizId: string,
): Promise<ReturnType<typeof best>> {
  const attempts = await db
    .selectFrom('quizAttempts')
    .select(['score', 'passed'])
    .where('enrollmentId', '=', enrollmentId)
    .where('quizId', '=', quizId)
    .execute();
  return best(attempts);
}
