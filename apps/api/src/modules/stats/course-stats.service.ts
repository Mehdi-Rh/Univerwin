import { Inject, Injectable } from '@nestjs/common';
import type {
  zAdminCourseList,
  zAdminCourseStats,
  zAdminListCoursesQuery,
} from '@univerwin/contracts/zod';
import { sql } from 'kysely';
import type { z } from 'zod';
import { Clock } from '../../shared/clock.js';
import { DB } from '../../shared/db/db.provider.js';
import type { Database } from '../../shared/db/db.js';
import { liveChapters, liveCourses } from '../../shared/live/live-content.js';
import { afterCursor, decodeCursor, toPage } from '../../shared/pagination/cursor.js';
import { Storage } from '../../shared/storage/storage.js';
import { isEligible } from '../certificates/eligibility.js';
import { mostMissed } from './course-stats.queries.js';
import { activeSince, dropOff, rate, roundedMean } from './policies.js';
import {
  assertLiveCourse,
  bestScores,
  enrollmentProgress,
  isActiveSince,
  readyVideos,
  visibleQuizzes,
} from './stats.queries.js';

export type CourseList = z.infer<typeof zAdminCourseList>;
export type CourseStats = z.infer<typeof zAdminCourseStats>;
export type CourseListQuery = z.infer<typeof zAdminListCoursesQuery>;
type CourseStatus = CourseList['items'][number]['status'];

@Injectable()
export class CourseStatsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly clock: Clock,
    private readonly storage: Storage,
  ) {}

  // FR-STAT-1, P-15: every live course, newest first, with its cohort numbers and the global summary.
  async list(query: CourseListQuery): Promise<CourseList> {
    const cursor = query.cursor === undefined ? null : decodeCursor(query.cursor);
    const rows = await liveCourses(this.db)
      .select([
        'id',
        'title',
        'status',
        'coverKey',
        'updatedAt',
        sql<string>`${sql.ref('createdAt')}::text`.as('sortKey'),
      ])
      .$call((qb) => (query.status ? qb.where('status', '=', query.status) : qb))
      .$call((qb) => (cursor ? qb.where(afterCursor('createdAt', 'id', cursor, 'desc')) : qb))
      .orderBy('createdAt', 'desc')
      .orderBy('id', 'desc')
      .limit(query.limit + 1)
      .execute();
    const page = toPage(rows, query.limit, (row) => ({ key: row.sortKey, id: row.id }));

    const since = activeSince(this.clock.now());
    const ids = page.items.map((course) => course.id);
    const [cohorts, scores, summary] = await Promise.all([
      this.cohorts(ids, since),
      this.avgScores(ids),
      this.summary(since),
    ]);
    const items = await Promise.all(
      page.items.map(async (course) => {
        const cohort = cohorts.find((c) => c.courseId === course.id);
        const enrolled = cohort?.enrolled ?? 0;
        const completed = cohort?.completed ?? 0;
        return {
          id: course.id,
          title: course.title,
          status: course.status as CourseStatus,
          coverUrl: course.coverKey ? await this.storage.readUrl(course.coverKey) : null,
          updatedAt: course.updatedAt.toISOString(),
          enrolled,
          active7d: cohort?.active7d ?? 0,
          completed,
          completionRate: rate(completed, enrolled),
          avgScore: roundedMean(scores.find((s) => s.courseId === course.id)?.avgScore),
        };
      }),
    );
    return { items, nextCursor: page.nextCursor, summary };
  }

  // FR-STAT-2: chapter completion (A-15), quiz pass rate and most-missed question (A-16, A-17), drop-off (A-18).
  async courseStats(courseId: string): Promise<CourseStats> {
    await assertLiveCourse(this.db, courseId);
    const [enrollments, chapters, videos, quizzes] = await Promise.all([
      this.db.selectFrom('enrollments').select('id').where('courseId', '=', courseId).execute(),
      liveChapters(this.db)
        .select(['chapters.id', 'chapters.title'])
        .where('courses.id', '=', courseId)
        .orderBy('chapters.position')
        .execute(),
      readyVideos(this.db)
        .select(['videos.id', 'videos.chapterId', 'videos.title', 'videos.durationSeconds'])
        .where('courses.id', '=', courseId)
        .orderBy('chapters.position')
        .orderBy('videos.position')
        .execute(),
      visibleQuizzes(this.db)
        .select(['quizzes.id', 'quizzes.chapterId', 'quizzes.title', 'quizzes.required'])
        .where('courses.id', '=', courseId)
        .orderBy('chapters.position')
        .orderBy('videos.position')
        .orderBy('quizzes.atSecond')
        .execute(),
    ]);
    const quizIds = quizzes.map((quiz) => quiz.id);
    const [done, results, missed, progress] = await Promise.all([
      this.doneItems(courseId),
      this.quizResults(quizIds),
      mostMissed(this.db, quizIds),
      this.creditedByVideo(videos.map((video) => video.id)),
    ]);

    const completedChapter = (chapterId: string, enrollmentId: string) =>
      isEligible([
        ...videos
          .filter((video) => video.chapterId === chapterId)
          .map((video) => ({
            kind: 'video' as const,
            deleted: false,
            ready: true,
            completed: done.has(`${enrollmentId}:${video.id}`),
          })),
        ...quizzes
          .filter((quiz) => quiz.chapterId === chapterId)
          .map((quiz) => ({
            kind: 'quiz' as const,
            deleted: false,
            required: quiz.required,
            passed: done.has(`${enrollmentId}:${quiz.id}`),
          })),
      ]);

    return {
      courseId,
      enrolled: enrollments.length,
      chapters: chapters.map((chapter) => {
        const completed = enrollments.filter((e) => completedChapter(chapter.id, e.id)).length;
        return {
          chapterId: chapter.id,
          title: chapter.title,
          completed,
          completionRate: rate(completed, enrollments.length),
        };
      }),
      quizzes: quizzes.map((quiz) => {
        const result = results.find((r) => r.quizId === quiz.id);
        const question = missed.find((m) => m.quizId === quiz.id);
        const attempted = result?.attempted ?? 0;
        const passed = result?.passed ?? 0;
        return {
          quizId: quiz.id,
          chapterId: quiz.chapterId,
          title: quiz.title,
          attempted,
          passed,
          passRate: rate(passed, attempted),
          mostMissed: question
            ? {
                questionId: question.questionId,
                prompt: question.prompt,
                correctRate: rate(question.correct, question.answered) ?? 0,
              }
            : null,
        };
      }),
      videos: videos.map((video) => {
        const credited = progress
          .filter((p) => p.videoId === video.id)
          .map((p) => p.creditedSeconds);
        return {
          videoId: video.id,
          chapterId: video.chapterId,
          title: video.title,
          started: credited.length,
          dropOff: dropOff(credited, video.durationSeconds ?? 0),
        };
      }),
    };
  }

  // Completed videos and passed quizzes of the course, as `${enrollmentId}:${itemId}` keys.
  private async doneItems(courseId: string): Promise<Set<string>> {
    const [videos, quizzes] = await Promise.all([
      this.db
        .selectFrom('videoProgress')
        .innerJoin('enrollments', 'enrollments.id', 'videoProgress.enrollmentId')
        .select(['videoProgress.enrollmentId', 'videoProgress.videoId as itemId'])
        .where('enrollments.courseId', '=', courseId)
        .where('videoProgress.completedAt', 'is not', null)
        .execute(),
      this.db
        .selectFrom('quizAttempts')
        .innerJoin('enrollments', 'enrollments.id', 'quizAttempts.enrollmentId')
        .select(['quizAttempts.enrollmentId', 'quizAttempts.quizId as itemId'])
        .distinct()
        .where('enrollments.courseId', '=', courseId)
        .where('quizAttempts.passed', '=', true)
        .execute(),
    ]);
    return new Set([...videos, ...quizzes].map((row) => `${row.enrollmentId}:${row.itemId}`));
  }

  // A-16: learners who attempted each quiz, and those with at least one pass.
  private async quizResults(quizIds: string[]) {
    if (quizIds.length === 0) return [];
    return this.db
      .selectFrom('quizAttempts')
      .select((eb) => [
        'quizId',
        eb.fn.count<number>('enrollmentId').distinct().as('attempted'),
        eb.fn
          .count<number>('enrollmentId')
          .distinct()
          .filterWhere('passed', '=', true)
          .as('passed'),
      ])
      .where('quizId', 'in', quizIds)
      .groupBy('quizId')
      .execute();
  }

  // A-18: each learner's furthest credited point per video (one progress row per learner and video).
  private async creditedByVideo(videoIds: string[]) {
    if (videoIds.length === 0) return [];
    return this.db
      .selectFrom('videoProgress')
      .select(['videoId', 'creditedSeconds'])
      .where('videoId', 'in', videoIds)
      .execute();
  }

  // D-01, D-02: per course, enrolments, active ones and completed ones (progress 100 %).
  private async cohorts(courseIds: string[], since: Date) {
    if (courseIds.length === 0) return [];
    const enrollments = enrollmentProgress(this.db)
      .select(isActiveSince(this.db, since).as('active'))
      .where('enrollments.courseId', 'in', courseIds)
      .as('e');
    return this.db
      .selectFrom(enrollments)
      .select((eb) => [
        'e.courseId',
        eb.fn.countAll<number>().as('enrolled'),
        eb.fn.countAll<number>().filterWhere('e.active', '=', true).as('active7d'),
        eb.fn.countAll<number>().filterWhere('e.progressPercent', '=', 100).as('completed'),
      ])
      .groupBy('e.courseId')
      .execute();
  }

  // D-03: mean of the (learner, quiz) best scores of each course.
  private async avgScores(courseIds: string[]) {
    if (courseIds.length === 0) return [];
    return this.db
      .selectFrom(bestScores(this.db).where('courses.id', 'in', courseIds).as('b'))
      .select((eb) => ['b.courseId', eb.fn.avg<number>('b.bestScore').as('avgScore')])
      .groupBy('b.courseId')
      .execute();
  }

  // P-15: distinct learners over every live course; completion = mean progress of all enrolments.
  private async summary(since: Date): Promise<CourseList['summary']> {
    const enrollments = enrollmentProgress(this.db)
      .select(isActiveSince(this.db, since).as('active'))
      .as('e');
    const cohort = await this.db
      .selectFrom(enrollments)
      .select((eb) => [
        eb.fn.count<number>('e.userId').distinct().as('learners'),
        eb.fn
          .count<number>('e.userId')
          .distinct()
          .filterWhere('e.active', '=', true)
          .as('active7d'),
        eb.fn.avg<number | null>('e.progressPercent').as('avgCompletion'),
      ])
      .executeTakeFirstOrThrow();
    const scores = await this.db
      .selectFrom(bestScores(this.db).as('b'))
      .select((eb) => eb.fn.avg<number | null>('b.bestScore').as('avgScore'))
      .executeTakeFirstOrThrow();
    return {
      learners: cohort.learners,
      active7d: cohort.active7d,
      avgCompletion: roundedMean(cohort.avgCompletion),
      avgScore: roundedMean(scores.avgScore),
    };
  }
}
