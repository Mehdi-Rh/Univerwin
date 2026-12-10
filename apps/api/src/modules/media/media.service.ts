import { Inject, Injectable } from '@nestjs/common';
import type {
  zAdminCoverUpload,
  zAdminCreatedVideo,
  zSignedMedia,
  zUploadTarget,
} from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { Clock } from '../../shared/clock.js';
import { DB } from '../../shared/db/db.provider.js';
import type { Database } from '../../shared/db/db.js';
import { newId } from '../../shared/db/uuid.js';
import { AppError } from '../../shared/errors/app-error.js';
import { liveChapters, liveCourses, liveVideos } from '../../shared/live/live-content.js';
import { READ_URL_SECONDS, Storage, UPLOAD_URL_SECONDS } from '../../shared/storage/storage.js';
import {
  courseNotFound,
  lockCourse,
  toAdminVideo,
  videoColumns,
  type AdminVideo,
} from '../content/content.queries.js';
import { MAX_VIDEOS_PER_CHAPTER } from '../content/policies.js';
import { coverKey, VIDEO_CONTENT_TYPE, videoKey, type CoverContentType } from './policies.js';
import { ProbeQueue } from './probe.queue.js';

export type UploadTarget = z.infer<typeof zUploadTarget>;
export type CreatedVideo = z.infer<typeof zAdminCreatedVideo>;
export type CoverUpload = z.infer<typeof zAdminCoverUpload>;
export type SignedMedia = z.infer<typeof zSignedMedia>;

const videoNotFound = () => new AppError('video_not_found', 404);

@Injectable()
export class MediaService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly clock: Clock,
    private readonly storage: Storage,
    private readonly probes: ProbeQueue,
  ) {}

  // FR-ADM-5: the row starts `uploading` with its key; the browser PUTs the file to MinIO (R-MD-01).
  async createVideo(chapterId: string, title: string): Promise<CreatedVideo> {
    const chapter = await liveChapters(this.db)
      .select('chapters.courseId')
      .where('chapters.id', '=', chapterId)
      .executeTakeFirst();
    if (!chapter) throw new AppError('chapter_not_found', 404);
    const id = newId();
    const key = videoKey(id, newId());
    const video = await this.db.transaction().execute(async (trx) => {
      await lockCourse(trx, chapter.courseId);
      const { count, last } = await liveVideos(trx)
        .select((eb) => [
          eb.fn.countAll<number>().as('count'),
          eb.fn.max<number | null>('videos.position').as('last'),
        ])
        .where('videos.chapterId', '=', chapterId)
        .executeTakeFirstOrThrow();
      if (count >= MAX_VIDEOS_PER_CHAPTER) throw new AppError('limit_reached', 409);
      return trx
        .insertInto('videos')
        .values({
          id,
          chapterId,
          title,
          position: (last ?? -1) + 1,
          status: 'uploading',
          storageKey: key,
        })
        .returning(videoColumns)
        .executeTakeFirstOrThrow();
    });
    return { video: toAdminVideo(video), ...(await this.uploadTarget(key, VIDEO_CONTENT_TYPE)) };
  }

  // A-10: a `failed` video, or one whose upload stopped (`uploading`), takes a new file. A ready one
  // would break credited progress; a processing one is being read by the probe job.
  async replaceVideoUpload(videoId: string): Promise<UploadTarget> {
    const key = videoKey(videoId, newId());
    const updated = await this.db
      .updateTable('videos')
      .set({
        status: 'uploading',
        storageKey: key,
        durationSeconds: null,
        sizeBytes: null,
        failureReason: null,
      })
      .where('id', '=', videoId)
      .where('status', 'in', ['failed', 'uploading'])
      .where('id', 'in', liveVideos(this.db).select('videos.id'))
      .executeTakeFirst();
    if (updated.numUpdatedRows === 0n) {
      await this.liveVideo(videoId);
      throw new AppError('video_not_replaceable', 409);
    }
    return this.uploadTarget(key, VIDEO_CONTENT_TYPE);
  }

  // Calling it again is harmless: a ready video is returned as is, otherwise the same job id collapses.
  async completeVideoUpload(videoId: string): Promise<AdminVideo> {
    const { video, storageKey } = await this.liveVideo(videoId);
    if (video.status === 'ready') return video;
    if (!storageKey || !(await this.storage.exists(storageKey))) {
      throw new AppError('upload_missing', 409);
    }
    const processing = await this.db
      .updateTable('videos')
      .set({ status: 'processing' })
      .where('id', '=', videoId)
      .where('status', 'in', ['uploading', 'processing'])
      .where('storageKey', '=', storageKey)
      .returning(videoColumns)
      .executeTakeFirst();
    if (!processing) return video;
    await this.probes.enqueue(videoId);
    return toAdminVideo(processing);
  }

  async previewVideo(videoId: string): Promise<SignedMedia> {
    const { video, storageKey } = await this.liveVideo(videoId);
    if (video.status !== 'ready' || !storageKey) throw new AppError('video_not_ready', 409);
    return {
      url: await this.storage.readUrl(storageKey),
      expiresAt: this.expiresAt(READ_URL_SECONDS),
    };
  }

  // The key is only stored when the admin saves it on the course (PATCH coverKey).
  async createCoverUpload(courseId: string, contentType: CoverContentType): Promise<CoverUpload> {
    const course = await liveCourses(this.db)
      .select('id')
      .where('id', '=', courseId)
      .executeTakeFirst();
    if (!course) throw courseNotFound();
    const key = coverKey(courseId, newId(), contentType);
    return { key, ...(await this.uploadTarget(key, contentType)) };
  }

  private async liveVideo(
    videoId: string,
  ): Promise<{ video: AdminVideo; storageKey: string | null }> {
    const row = await liveVideos(this.db)
      .select([...videoColumns, 'videos.storageKey'])
      .where('videos.id', '=', videoId)
      .executeTakeFirst();
    if (!row) throw videoNotFound();
    const { storageKey, ...video } = row;
    return { video: toAdminVideo(video), storageKey };
  }

  private async uploadTarget(key: string, contentType: string): Promise<UploadTarget> {
    return {
      uploadUrl: await this.storage.uploadUrl(key, contentType),
      expiresAt: this.expiresAt(UPLOAD_URL_SECONDS),
    };
  }

  private expiresAt(seconds: number): string {
    return new Date(this.clock.now().getTime() + seconds * 1000).toISOString();
  }
}
