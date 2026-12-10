import { Inject, Injectable } from '@nestjs/common';
import type { zLearnerCatalogueCourse, zLearnerListCatalogueQuery } from '@univerwin/contracts/zod';
import { sql } from 'kysely';
import type { z } from 'zod';
import { DB } from '../../shared/db/db.provider.js';
import type { Database } from '../../shared/db/db.js';
import { liveCourses } from '../../shared/live/live-content.js';
import { afterCursor, decodeCursor, toPage, type Page } from '../../shared/pagination/cursor.js';
import { Storage } from '../../shared/storage/storage.js';
import { buildChapters, courseVideos, EMPTY_CONTENT, summarize } from './courses.outline.js';
import { loadContent, myEnrollments } from './courses.queries.js';
import { CATALOGUE_STATUS, isEnrolled } from './policies.js';

/** One course card of the catalogue, as the contract describes it. */
export type CatalogueCourse = z.infer<typeof zLearnerCatalogueCourse>;
/** The page request: `limit` (how many courses) and `cursor` (where the last page stopped; empty for the first page). */
export type PageQuery = z.infer<typeof zLearnerListCatalogueQuery>;

/** Builds the catalogue: the list of courses a learner can enrol in. */
@Injectable()
export class CatalogService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly storage: Storage,
  ) {}

  // FR-LRN-1, A-21: published courses, newest first; drafts and archived courses never listed (D-04).
  /**
   * Returns one page of published courses, newest first.
   * For each course: title, description, cover image link, number of chapters and videos, total length,
   * and, if this learner is enrolled, the learner's progress %.
   * Never lists draft, archived or deleted courses.
   * Asks for one course more than `limit`, to know if there is a next page.
   * Does not change any data.
   */
  async list(userId: string, query: PageQuery): Promise<Page<CatalogueCourse>> {
    const cursor = query.cursor === undefined ? null : decodeCursor(query.cursor);
    const rows = await liveCourses(this.db)
      .select([
        'id',
        'title',
        'description',
        'coverKey',
        'publishedAt',
        sql<string>`${sql.ref('publishedAt')}::text`.as('sortKey'),
      ])
      .where('status', '=', CATALOGUE_STATUS)
      .$narrowType<{ publishedAt: Date }>()
      .$call((qb) => (cursor ? qb.where(afterCursor('publishedAt', 'id', cursor, 'desc')) : qb))
      .orderBy('publishedAt', 'desc')
      .orderBy('id', 'desc')
      .limit(query.limit + 1)
      .execute();
    const page = toPage(rows, query.limit, (row) => ({ key: row.sortKey, id: row.id }));

    const ids = page.items.map((course) => course.id);
    const contents = await loadContent(this.db, ids, userId);
    const enrollments = await myEnrollments(this.db, userId, ids);
    const items = await Promise.all(
      page.items.map(async (course): Promise<CatalogueCourse> => {
        const content = contents.get(course.id) ?? EMPTY_CONTENT;
        const enrolled = isEnrolled(enrollments.find((e) => e.courseId === course.id));
        return {
          id: course.id,
          title: course.title,
          description: course.description,
          coverUrl: course.coverKey ? await this.storage.readUrl(course.coverKey) : null,
          publishedAt: course.publishedAt.toISOString(),
          chapterCount: content.chapters.length,
          videoCount: courseVideos(content).length,
          totalDurationSeconds: courseVideos(content).reduce(
            (sum, v) => sum + v.durationSeconds,
            0,
          ),
          enrolled,
          progressPercent: enrolled
            ? summarize(buildChapters(content), true).progressPercent
            : null,
        };
      }),
    );
    return { items, nextCursor: page.nextCursor };
  }
}
