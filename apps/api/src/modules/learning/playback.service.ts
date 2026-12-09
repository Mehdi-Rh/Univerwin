import { Inject, Injectable } from '@nestjs/common';
import type { zLearnerPlayback } from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { Clock } from '../../shared/clock.js';
import { DB } from '../../shared/db/db.provider.js';
import type { Database } from '../../shared/db/db.js';
import { Storage } from '../../shared/storage/storage.js';
import { learnerVideo, quizGates } from './playback.queries.js';
import { playbackUrlSeconds } from './policies.js';

export type Playback = z.infer<typeof zLearnerPlayback>;

@Injectable()
export class PlaybackService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly clock: Clock,
    private readonly storage: Storage,
  ) {}

  // FR-LRN-4: resume point, credit and quiz markers with a signed URL (R-MD-02: the key never leaves the API).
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
