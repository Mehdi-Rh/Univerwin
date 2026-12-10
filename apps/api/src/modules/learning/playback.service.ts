import { Inject, Injectable } from '@nestjs/common';
import type { zLearnerPlayback } from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { Clock } from '../../shared/clock.js';
import { DB } from '../../shared/db/db.provider.js';
import type { Database } from '../../shared/db/db.js';
import { Storage } from '../../shared/storage/storage.js';
import { learnerVideo, quizGates } from './playback.queries.js';
import { playbackUrlSeconds } from './policies.js';

/** What the player gets for one video, as the contract describes it. */
export type Playback = z.infer<typeof zLearnerPlayback>;

/** Gives the video player everything it needs to start a video. */
@Injectable()
export class PlaybackService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly clock: Clock,
    private readonly storage: Storage,
  ) {}

  // FR-LRN-4: resume point, credit and quiz markers with a signed URL (R-MD-02: the key never leaves the API).
  /**
   * Returns, for one video:
   * - url: a temporary link to the video file (see `playbackUrlSeconds`), and expiresAt: when it stops working.
   * - resumeAt: where the learner stopped last time (0 the first time).
   * - creditedSeconds: how much counts as watched. The player does not let the learner seek past it.
   * - completed: true when 90 % is watched.
   * - quizMarkers: the in-video quizzes, with their second and if they are already answered.
   * The file's storage key (its name in MinIO) is never sent: only the temporary link.
   * Errors: 404 if the learner cannot see the video, 403 if not enrolled (see `learnerVideo`).
   * Does not save progress: the player sends progress to ProgressService.
   */
  async get(userId: string, videoId: string): Promise<Playback> {
    const video = await learnerVideo(this.db, userId, videoId);
    const progress = await this.db
      .selectFrom('videoProgress')
      .select(['lastPosition', 'creditedSeconds', 'completedAt'])
      .where('enrollmentId', '=', video.enrollmentId)
      .where('videoId', '=', video.id)
      .executeTakeFirst();
    const seconds = playbackUrlSeconds(video.durationSeconds);
    return {
      videoId: video.id,
      url: await this.storage.readUrl(video.storageKey, seconds),
      expiresAt: new Date(this.clock.now().getTime() + seconds * 1000).toISOString(),
      durationSeconds: video.durationSeconds,
      resumeAt: progress?.lastPosition ?? 0,
      creditedSeconds: progress?.creditedSeconds ?? 0,
      completed: progress?.completedAt != null,
      quizMarkers: await quizGates(this.db, video.enrollmentId, video.id),
    };
  }
}
