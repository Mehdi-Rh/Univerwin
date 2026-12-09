import { Inject, Injectable } from '@nestjs/common';
import { Clock } from '../../shared/clock.js';
import { DB } from '../../shared/db/db.provider.js';
import type { Database } from '../../shared/db/db.js';
import { AppError } from '../../shared/errors/app-error.js';
import { liveChapters, liveQuizzes, liveVideos } from '../../shared/live/live-content.js';
import {
  finalPosition,
  lockCourse,
  negativePosition,
  toAdminVideo,
  videoColumns,
  type AdminVideo,
} from './content.queries.js';
import { isExactOrder, MAX_QUIZZES_PER_CHAPTER } from './policies.js';

export type { AdminVideo };

const videoNotFound = () => new AppError('video_not_found', 404);

@Injectable()
export class VideosService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly clock: Clock,
  ) {}

  // Ids of videos from another chapter of the same course are moved here; their in-video
  // quizzes follow through the composite FK's ON UPDATE CASCADE (06a).
  async reorder(chapterId: string, videoIds: string[]): Promise<void> {
    const chapter = await liveChapters(this.db)
      .select('chapters.courseId')
      .where('chapters.id', '=', chapterId)
      .executeTakeFirst();
    if (!chapter) throw new AppError('chapter_not_found', 404);
    await this.db.transaction().execute(async (trx) => {
      await lockCourse(trx, chapter.courseId);
      const videos = await liveVideos(trx)
        .select(['videos.id', 'videos.chapterId'])
        .where('chapters.courseId', '=', chapter.courseId)
        .where((eb) =>
          eb.or([eb('videos.chapterId', '=', chapterId), eb('videos.id', 'in', videoIds)]),
        )
        .execute();
      const current = videos.map(({ id }) => id);
      if (!isExactOrder(videoIds, current)) throw new AppError('order_mismatch', 422);
      const moved = videos.filter((video) => video.chapterId !== chapterId).map(({ id }) => id);
      if (moved.length > 0) await this.checkQuizLimit(trx, chapterId, moved);
      for (const position of [negativePosition, finalPosition]) {
        await trx
          .updateTable('videos')
          .set({ chapterId, position: position(videoIds) })
          .where('id', 'in', videoIds)
          .execute();
      }
    });
  }

  async rename(videoId: string, title: string): Promise<AdminVideo> {
    const video = await this.db
      .updateTable('videos')
      .set({ title })
      .where('id', '=', videoId)
      .where('id', 'in', liveVideos(this.db).select('videos.id'))
      .returning(videoColumns)
      .executeTakeFirst();
    if (!video) throw videoNotFound();
    return toAdminVideo(video);
  }

  // FR-ADM-10, A-13: hides the video and its in-video quizzes; progress and attempts stay.
  async remove(videoId: string): Promise<void> {
    const deleted = await this.db
      .updateTable('videos')
      .set({ deletedAt: this.clock.now() })
      .where('id', '=', videoId)
      .where('id', 'in', liveVideos(this.db).select('videos.id'))
      .executeTakeFirst();
    if (deleted.numUpdatedRows === 0n) throw videoNotFound();
  }

  // Moved videos bring their quizzes, which must still fit the chapter's quiz cap.
  private async checkQuizLimit(trx: Database, chapterId: string, moved: string[]): Promise<void> {
    const { count } = await liveQuizzes(trx)
      .select((eb) => eb.fn.countAll<number>().as('count'))
      .where((eb) =>
        eb.or([eb('quizzes.chapterId', '=', chapterId), eb('quizzes.videoId', 'in', moved)]),
      )
      .executeTakeFirstOrThrow();
    if (count > MAX_QUIZZES_PER_CHAPTER) throw new AppError('limit_reached', 409);
  }
}
