import type { Kysely } from 'kysely';
import type { DB } from '../../shared/db/types.js';
import { AppError } from '../../shared/errors/app-error.js';
import { liveQuizzes, liveVideos } from '../../shared/live/live-content.js';
import { videoRefusal } from './policies.js';
import type { QuizGate } from './progression.js';

// File: database queries for one video, shared by the player (playback) and the progress reports.

/** A video the learner can watch: its id, length, file name in storage, and the learner's enrolment id. */
export interface LearnerVideo {
  id: string;
  durationSeconds: number;
  storageKey: string;
  enrollmentId: string;
}

/**
 * A live, ready video of a course this learner can see and is enrolled in; the enrolment comes from the video's own course.
 * Finds the video and checks the rules (see `videoRefusal` in policies.ts):
 * - Error 404 'video_not_found': the video does not exist, is deleted, is not ready, or its course is hidden.
 * - Error 403 'not_enrolled': the learner can see the course but is not enrolled.
 * Does not change any data.
 */
export async function learnerVideo(
  db: Kysely<DB>,
  userId: string,
  videoId: string,
): Promise<LearnerVideo> {
  const row = await liveVideos(db)
    .leftJoin('enrollments', (join) =>
      join.onRef('enrollments.courseId', '=', 'courses.id').on('enrollments.userId', '=', userId),
    )
    .select([
      'videos.id',
      'videos.durationSeconds',
      'videos.storageKey',
      'courses.status',
      'courses.deletedAt',
      'enrollments.id as enrollmentId',
    ])
    .where('videos.id', '=', videoId)
    .where('videos.status', '=', 'ready')
    // A ready video always has both (CHECK in the videos table).
    .$narrowType<{ durationSeconds: number; storageKey: string }>()
    .executeTakeFirst();
  const enrollment = row?.enrollmentId ? { id: row.enrollmentId } : null;
  const refusal = videoRefusal(row, enrollment);
  if (refusal === 'video_not_found') throw new AppError(refusal, 404);
  if (refusal === 'not_enrolled' || !row || !enrollment) throw new AppError('not_enrolled', 403);
  return {
    id: row.id,
    durationSeconds: row.durationSeconds,
    storageKey: row.storageKey,
    enrollmentId: enrollment.id,
  };
}

/**
 * The video's live in-video quizzes by second; `submitted` = any attempt, a pass is not needed (FR-LRN-7).
 * Returns them sorted by second. Deleted quizzes are not returned.
 * Does not check that the learner may see the video: call `learnerVideo` first.
 */
export function quizGates(
  db: Kysely<DB>,
  enrollmentId: string,
  videoId: string,
): Promise<QuizGate[]> {
  return liveQuizzes(db)
    .select((eb) => [
      'quizzes.id as quizId',
      'quizzes.atSecond',
      eb
        .exists(
          eb
            .selectFrom('quizAttempts')
            .select('quizAttempts.id')
            .whereRef('quizAttempts.quizId', '=', 'quizzes.id')
            .where('quizAttempts.enrollmentId', '=', enrollmentId),
        )
        .$castTo<boolean>()
        .as('submitted'),
    ])
    .where('quizzes.videoId', '=', videoId)
    .where('quizzes.atSecond', 'is not', null)
    .$narrowType<{ atSecond: number }>()
    .orderBy('quizzes.atSecond')
    .execute();
}
