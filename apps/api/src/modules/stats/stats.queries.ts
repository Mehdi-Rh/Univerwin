import { sql } from 'kysely';
import type { Database } from '../../shared/db/db.js';
import { AppError } from '../../shared/errors/app-error.js';
import { liveCourses, liveQuizzes, liveVideos } from '../../shared/live/live-content.js';

// R-ED-08: every number here comes from video_progress and quiz_attempts, nothing else.

/** A-14: only live, ready videos count. */
export function readyVideos(db: Database) {
  return liveVideos(db).where('videos.status', '=', 'ready');
}

/** Live quizzes the learner can see: an in-video quiz only while its video is ready (A-14). */
export function visibleQuizzes(db: Database) {
  return liveQuizzes(db).where((eb) =>
    eb.or([eb('quizzes.videoId', 'is', null), eb('videos.status', '=', 'ready')]),
  );
}

const enrollmentId = sql.ref<string>('enrollments.id');
const enrollmentCourseId = sql.ref<string>('enrollments.courseId');

// A-14 in SQL with the same floor as courseProgress(), so admin and learner see one number.
function progressPercent(db: Database) {
  const videos = readyVideos(db).where('courses.id', '=', enrollmentCourseId);
  const quizzes = visibleQuizzes(db)
    .where('courses.id', '=', enrollmentCourseId)
    .where('quizzes.required', '=', true);
  const counted = sql`${videos.select((eb) => eb.fn.countAll().as('n'))} + ${quizzes.select((eb) => eb.fn.countAll().as('n'))}`;
  const completedVideos = videos
    .innerJoin('videoProgress', 'videoProgress.videoId', 'videos.id')
    .where('videoProgress.enrollmentId', '=', enrollmentId)
    .where('videoProgress.completedAt', 'is not', null)
    .select((eb) => eb.fn.countAll().as('n'));
  const passedQuizzes = quizzes
    .where((eb) =>
      eb.exists(
        eb
          .selectFrom('quizAttempts')
          .select('quizAttempts.id')
          .whereRef('quizAttempts.quizId', '=', 'quizzes.id')
          .where('quizAttempts.enrollmentId', '=', enrollmentId)
          .where('quizAttempts.passed', '=', true),
      ),
    )
    .select((eb) => eb.fn.countAll().as('n'));
  return sql<number>`coalesce((${completedVideos} + ${passedQuizzes}) * 100 / nullif(${counted}, 0), 0)::int`;
}

/** One row per enrolment of a live course, with its course progress %. */
export function enrollmentProgress(db: Database) {
  return db
    .selectFrom('enrollments')
    .innerJoin('courses', 'courses.id', 'enrollments.courseId')
    .where('courses.deletedAt', 'is', null)
    .select([
      'enrollments.id',
      'enrollments.courseId',
      'enrollments.userId',
      progressPercent(db).as('progressPercent'),
    ]);
}

/** D-01: a progress report or a quiz attempt on this enrolment since `since`. */
export function isActiveSince(db: Database, since: Date) {
  const reported = db
    .selectFrom('videoProgress')
    .select('videoProgress.id')
    .where('videoProgress.enrollmentId', '=', enrollmentId)
    .where('videoProgress.lastReportAt', '>=', since);
  const attempted = db
    .selectFrom('quizAttempts')
    .select('quizAttempts.id')
    .where('quizAttempts.enrollmentId', '=', enrollmentId)
    .where('quizAttempts.submittedAt', '>=', since);
  return sql<boolean>`(exists ${reported} or exists ${attempted})`;
}

/** D-03: one best score per (enrolment, quiz), visible quizzes only. */
export function bestScores(db: Database) {
  return visibleQuizzes(db)
    .innerJoin('quizAttempts', 'quizAttempts.quizId', 'quizzes.id')
    .select((eb) => [
      'courses.id as courseId',
      'quizAttempts.enrollmentId',
      'quizzes.id as quizId',
      eb.fn.max<number>('quizAttempts.score').as('bestScore'),
      eb.fn<boolean>('bool_or', ['quizAttempts.passed']).as('passed'),
    ])
    .groupBy(['courses.id', 'quizAttempts.enrollmentId', 'quizzes.id']);
}

/** Throws 404 `course_not_found` unless the course is live (any status). */
export async function assertLiveCourse(db: Database, courseId: string): Promise<void> {
  const course = await liveCourses(db).select('id').where('id', '=', courseId).executeTakeFirst();
  if (!course) throw new AppError('course_not_found', 404);
}
