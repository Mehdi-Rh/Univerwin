import { Controller, Get, Param } from '@nestjs/common';
import { zLearnerGetPlaybackPath } from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { ZodPipe } from '../../shared/validation/zod.pipe.js';
import { Permission } from '../auth/access.decorators.js';
import { CurrentSession } from '../auth/current-session.js';
import type { Session } from '../auth/session.store.js';
import { PlaybackService, type Playback } from './playback.service.js';

type PlaybackPath = z.infer<typeof zLearnerGetPlaybackPath>;

/**
 * The video player API: `GET /v1/videos/:videoId/playback`.
 * Only receives the request, checks it, and calls PlaybackService. No rules here.
 */
@Controller('v1/videos')
export class PlaybackController {
  constructor(private readonly playback: PlaybackService) {}

  /** Returns what the player needs to play one video. Learners only. The video id must be a valid UUID. */
  @Permission('read', 'Learning')
  @Get(':videoId/playback')
  get(
    @CurrentSession() session: Session,
    @Param(new ZodPipe(zLearnerGetPlaybackPath)) path: PlaybackPath,
  ): Promise<Playback> {
    return this.playback.get(session.userId, path.videoId);
  }
}
