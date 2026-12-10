import type { Kysely } from 'kysely';
import type { DB } from '../../shared/db/types.js';
import { liveChapters, liveQuizzes, liveVideos } from '../../shared/live/live-content.js';
import type { CourseContent } from './courses.outline.js';

// File: the database queries that load a course's content for the learner pages.

/**
 * Live content of each course with this learner's progress and best scores; three queries for any number of courses.
 * Loads: chapters (in order), ready videos (in order) with the learner's position and watched time,
 * and quizzes with the learner's best score and "passed" (true if any attempt passed).
 * "Live" = not deleted, and no parent (chapter, course, video) deleted.
 * Videos that are not ready (still uploading or checking, or failed) are not loaded.
 * Returns a map: course id → content. A course with no chapters gets an empty content.
 * Does not change any data.
 */
export async function loadContent(
  db: Kysely<DB>,
  courseIds: string[],
  userId: string,
): Promise<Map<string, CourseContent>> {
  const contents = new Map<string, CourseContent>(courseIds.map((id) => [id, { chapters: [] }]));
  if (courseIds.length === 0) return contents;

  const chapters = await liveChapters(db)
    .select(['chapters.courseId', 'chapters.id', 'chapters.title'])
    .where('courses.id', 'in', courseIds)
    .orderBy('chapters.position')
    .execute();
  const videos = await liveVideos(db)
    .leftJoin('enrollments', (join) =>
      join.onRef('enrollments.courseId', '=', 'courses.id').on('enrollments.userId', '=', userId),
    )
    .leftJoin('videoProgress', (join) =>
      join
        .onRef('videoProgress.videoId', '=', 'videos.id')
        .onRef('videoProgress.enrollmentId', '=', 'enrollments.id'),
    )
    .select([
      'videos.chapterId',
      'videos.id',
      'videos.title',
      'videos.durationSeconds',
      'videoProgress.lastPosition',
      'videoProgress.creditedSeconds',
      'videoProgress.completedAt',
    ])
    .where('courses.id', 'in', courseIds)
    .where('videos.status', '=', 'ready')
    .orderBy('chapters.position')
    .orderBy('videos.position')
    .execute();
  const quizzes = await liveQuizzes(db)
    .leftJoin('enrollments', (join) =>
      join.onRef('enrollments.courseId', '=', 'courses.id').on('enrollments.userId', '=', userId),
    )
    .select((eb) => {
      const attempts = eb
        .selectFrom('quizAttempts')
        .whereRef('quizAttempts.quizId', '=', 'quizzes.id')
        .whereRef('quizAttempts.enrollmentId', '=', 'enrollments.id');
      return [
        'quizzes.chapterId',
        'quizzes.id',
        'quizzes.title',
        'quizzes.placement',
        'quizzes.videoId',
        'quizzes.atSecond',
        'quizzes.required',
        'quizzes.passScore',
        attempts.select((a) => a.fn.max('quizAttempts.score').as('best')).as('bestScore'),
        eb
          .exists(attempts.select('quizAttempts.id').where('quizAttempts.passed', '=', true))
          .$castTo<boolean>()
          .as('passed'),
      ];
    })
    .where('courses.id', 'in', courseIds)
    .execute();

  const byId = new Map<string, CourseContent['chapters'][number]>();
  for (const { courseId, ...row } of chapters) {
    const chapter = { ...row, videos: [], quizzes: [] };
    byId.set(chapter.id, chapter);
    contents.get(courseId)?.chapters.push(chapter);
  }
  for (const video of videos) {
    byId.get(video.chapterId)?.videos.push({
      id: video.id,
      title: video.title,
      durationSeconds: video.durationSeconds ?? 0,
      lastPosition: video.lastPosition ?? 0,
      creditedSeconds: video.creditedSeconds ?? 0,
      completed: video.completedAt != null,
    });
  }
  for (const { chapterId, ...quiz } of quizzes) {
    byId.get(chapterId)?.quizzes.push({
      ...quiz,
      placement: quiz.placement === 'in_video' ? 'in_video' : 'chapter_end',
      bestScore: quiz.bestScore ?? null,
    });
  }
  return contents;
}

/**
 * This learner's enrolment in each course, with its certificate code once issued.
 * Returns one row per enrolled course; a course where the learner is not enrolled has no row.
 * certificateCode is null until the certificate is made.
 */
export async function myEnrollments(db: Kysely<DB>, userId: string, courseIds: string[]) {
  if (courseIds.length === 0) return [];
  return db
    .selectFrom('enrollments')
    .leftJoin('certificates', 'certificates.enrollmentId', 'enrollments.id')
    .select(['enrollments.id', 'enrollments.courseId', 'certificates.code as certificateCode'])
    .where('enrollments.userId', '=', userId)
    .where('enrollments.courseId', 'in', courseIds)
    .execute();
}
