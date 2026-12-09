import { Inject, Injectable } from '@nestjs/common';
import { Clock } from '../../shared/clock.js';
import { DB } from '../../shared/db/db.provider.js';
import type { Database } from '../../shared/db/db.js';
import { newId } from '../../shared/db/uuid.js';
import { AppError } from '../../shared/errors/app-error.js';
import { liveChapters } from '../../shared/live/live-content.js';
import {
  courseChapters,
  finalPosition,
  lockCourse,
  negativePosition,
  type AdminChapter,
} from './content.queries.js';
import { isExactOrder, MAX_CHAPTERS_PER_COURSE } from './policies.js';

export type { AdminChapter };

const chapterNotFound = () => new AppError('chapter_not_found', 404);

@Injectable()
export class ChaptersService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly clock: Clock,
  ) {}

  async create(courseId: string, title: string): Promise<AdminChapter> {
    const chapter = await this.db.transaction().execute(async (trx) => {
      await lockCourse(trx, courseId);
      const live = await this.liveChapterIds(trx, courseId);
      if (live.length >= MAX_CHAPTERS_PER_COURSE) throw new AppError('limit_reached', 409);
      const { last } = await liveChapters(trx)
        .select((eb) => eb.fn.coalesce(eb.fn.max('chapters.position'), eb.val(-1)).as('last'))
        .where('chapters.courseId', '=', courseId)
        .executeTakeFirstOrThrow();
      return trx
        .insertInto('chapters')
        .values({ id: newId(), courseId, title, position: Number(last) + 1 })
        .returning(['id', 'title'])
        .executeTakeFirstOrThrow();
    });
    return { ...chapter, videos: [], quizzes: [] };
  }

  async reorder(courseId: string, chapterIds: string[]): Promise<void> {
    await this.db.transaction().execute(async (trx) => {
      await lockCourse(trx, courseId);
      if (!isExactOrder(chapterIds, await this.liveChapterIds(trx, courseId))) {
        throw new AppError('order_mismatch', 422);
      }
      for (const position of [negativePosition, finalPosition]) {
        await trx
          .updateTable('chapters')
          .set({ position: position(chapterIds) })
          .where('id', 'in', chapterIds)
          .execute();
      }
    });
  }

  async rename(chapterId: string, title: string): Promise<AdminChapter> {
    const { courseId } = await this.findChapter(chapterId);
    await this.db.updateTable('chapters').set({ title }).where('id', '=', chapterId).execute();
    const chapter = (await courseChapters(this.db, courseId)).find(({ id }) => id === chapterId);
    if (!chapter) throw chapterNotFound();
    return chapter;
  }

  // FR-ADM-10, A-13: hides the chapter and what is under it; progress and attempts stay.
  async remove(chapterId: string): Promise<void> {
    await this.findChapter(chapterId);
    await this.db
      .updateTable('chapters')
      .set({ deletedAt: this.clock.now() })
      .where('id', '=', chapterId)
      .execute();
  }

  private async findChapter(chapterId: string): Promise<{ courseId: string }> {
    const chapter = await liveChapters(this.db)
      .select('chapters.courseId')
      .where('chapters.id', '=', chapterId)
      .executeTakeFirst();
    if (!chapter) throw chapterNotFound();
    return chapter;
  }

  private async liveChapterIds(trx: Database, courseId: string): Promise<string[]> {
    const rows = await liveChapters(trx)
      .select('chapters.id')
      .where('chapters.courseId', '=', courseId)
      .execute();
    return rows.map(({ id }) => id);
  }
}
