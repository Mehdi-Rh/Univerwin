import type { Kysely } from 'kysely';
import type { DB } from '../../shared/db/types.js';
import { liveQuizzes, liveVideos } from '../../shared/live/live-content.js';
import { isEligible } from './eligibility.js';

// FR-LRN-12: loads the enrolment's live items with this learner's results, then applies the pure rule.
export async function isEnrollmentEligible(db: Kysely<DB>, enrollmentId: string): Promise<boolean> {
  const enrollment = await db
    .selectFrom('enrollments')
    .select('courseId')
    .where('id', '=', enrollmentId)
    .executeTakeFirst();
  if (!enrollment) return false;
  const videos = await liveVideos(db)
    .leftJoin('videoProgress', (join) =>
      join
        .onRef('videoProgress.videoId', '=', 'videos.id')
        .on('videoProgress.enrollmentId', '=', enrollmentId),
    )
    .select(['videos.status', 'videoProgress.completedAt'])
    .where('courses.id', '=', enrollment.courseId)
    .execute();
  const quizzes = await liveQuizzes(db)
    .select((eb) => [
      'quizzes.required',
      eb
        .exists(
          eb
            .selectFrom('quizAttempts')
            .select('quizAttempts.id')
            .whereRef('quizAttempts.quizId', '=', 'quizzes.id')
            .where('quizAttempts.enrollmentId', '=', enrollmentId)
            .where('quizAttempts.passed', '=', true),
        )
        .$castTo<boolean>()
        .as('passed'),
    ])
    .where('courses.id', '=', enrollment.courseId)
    .execute();
  return isEligible([
    ...videos.map((v) => ({
      kind: 'video' as const,
      deleted: false,
      ready: v.status === 'ready',
      completed: v.completedAt !== null,
    })),
    ...quizzes.map((q) => ({
      kind: 'quiz' as const,
      deleted: false,
      required: q.required,
      passed: q.passed,
    })),
  ]);
}
