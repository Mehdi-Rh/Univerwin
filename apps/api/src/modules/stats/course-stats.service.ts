import { Inject, Injectable } from '@nestjs/common';
import type { zAdminCourseList, zAdminListCoursesQuery } from '@univerwin/contracts/zod';
import { sql } from 'kysely';
import type { z } from 'zod';
import { Clock } from '../../shared/clock.js';
import { DB } from '../../shared/db/db.provider.js';
import type { Database } from '../../shared/db/db.js';
import { liveCourses } from '../../shared/live/live-content.js';
import { afterCursor, decodeCursor, toPage } from '../../shared/pagination/cursor.js';
import { Storage } from '../../shared/storage/storage.js';
import { activeSince, rate, roundedMean } from './policies.js';
import { bestScores, enrollmentProgress, isActiveSince } from './stats.queries.js';

export type CourseList = z.infer<typeof zAdminCourseList>;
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
