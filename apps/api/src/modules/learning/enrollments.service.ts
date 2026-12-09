import { Inject, Injectable } from '@nestjs/common';
import type { zLearnerEnrollment, zLearnerMyCourse } from '@univerwin/contracts/zod';
import { sql } from 'kysely';
import type { z } from 'zod';
import { Clock } from '../../shared/clock.js';
import { DB } from '../../shared/db/db.provider.js';
import type { Database } from '../../shared/db/db.js';
import { newId } from '../../shared/db/uuid.js';
import { AppError } from '../../shared/errors/app-error.js';
import { liveCourses } from '../../shared/live/live-content.js';
import { afterCursor, decodeCursor, toPage, type Page } from '../../shared/pagination/cursor.js';
import { Storage } from '../../shared/storage/storage.js';
import { CertificatesService } from '../certificates/certificates.service.js';
import type { PageQuery } from './catalog.service.js';
import { buildChapters, courseVideos, EMPTY_CONTENT, summarize } from './courses.outline.js';
import { loadContent } from './courses.queries.js';
import { ENROLLED_STATUSES, enrollmentRefusal, type LearnerStatus } from './policies.js';

export type Enrollment = z.infer<typeof zLearnerEnrollment>;
export type MyCourse = z.infer<typeof zLearnerMyCourse>;

@Injectable()
export class EnrollmentsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly clock: Clock,
    private readonly storage: Storage,
    private readonly certificates: CertificatesService,
  ) {}

  // FR-LRN-3: the unique (user, course) constraint makes a second call a no-op that answers the same body.
  async enroll(userId: string, courseId: string): Promise<Enrollment> {
    const course = await liveCourses(this.db)
      .select(['status', 'deletedAt'])
      .where('id', '=', courseId)
      .executeTakeFirst();
    const refusal = enrollmentRefusal(course);
    if (refusal === 'course_not_found') throw new AppError(refusal, 404);
    if (refusal === 'course_not_published') throw new AppError(refusal, 409);

    await this.db
      .insertInto('enrollments')
      .values({ id: newId(), userId, courseId, lastActivityAt: this.clock.now() })
      .onConflict((oc) => oc.columns(['userId', 'courseId']).doNothing())
      .execute();
    const enrollment = await this.db
      .selectFrom('enrollments')
      .select('createdAt')
      .where('userId', '=', userId)
      .where('courseId', '=', courseId)
      .executeTakeFirstOrThrow();
    return { courseId, enrolledAt: enrollment.createdAt.toISOString() };
  }

  // FR-LRN-11, P-14: my live courses (published or archived), most recent activity first.
  async listMine(userId: string, query: PageQuery): Promise<Page<MyCourse>> {
    const cursor = query.cursor === undefined ? null : decodeCursor(query.cursor);
    const rows = await liveCourses(this.db)
      .innerJoin('enrollments', 'enrollments.courseId', 'courses.id')
      .leftJoin('certificates', 'certificates.enrollmentId', 'enrollments.id')
      .select([
        'courses.id',
        'courses.title',
        'courses.coverKey',
        'courses.status',
        'enrollments.id as enrollmentId',
        'enrollments.lastActivityAt',
        'certificates.code as certificateCode',
        sql<string>`${sql.ref('enrollments.lastActivityAt')}::text`.as('sortKey'),
      ])
      .where('enrollments.userId', '=', userId)
      .where('courses.status', 'in', ENROLLED_STATUSES)
      .$narrowType<{ status: LearnerStatus }>()
      .$call((qb) =>
        cursor
          ? qb.where(afterCursor('enrollments.lastActivityAt', 'enrollments.id', cursor, 'desc'))
          : qb,
      )
      .orderBy('enrollments.lastActivityAt', 'desc')
      .orderBy('enrollments.id', 'desc')
      .limit(query.limit + 1)
      .execute();
    const page = toPage(rows, query.limit, (row) => ({ key: row.sortKey, id: row.enrollmentId }));

    const contents = await loadContent(
      this.db,
      page.items.map((row) => row.id),
      userId,
    );
    const items = await Promise.all(
      page.items.map(async (row): Promise<MyCourse> => {
        const content = contents.get(row.id) ?? EMPTY_CONTENT;
        const summary = summarize(buildChapters(content), true);
        // D-07: a completed course still without a certificate gets its job again (a lost job is recovered on read).
        if (summary.completed && row.certificateCode === null) {
          await this.certificates.checkAndEnqueue(row.enrollmentId);
        }
        return {
          id: row.id,
          title: row.title,
          coverUrl: row.coverKey ? await this.storage.readUrl(row.coverKey) : null,
          status: row.status,
          chapterCount: content.chapters.length,
          totalDurationSeconds: courseVideos(content).reduce(
            (sum, v) => sum + v.durationSeconds,
            0,
          ),
          ...summary,
          lastActivityAt: row.lastActivityAt.toISOString(),
          certificateCode: row.certificateCode,
        };
      }),
    );
    return { items, nextCursor: page.nextCursor };
  }
}
