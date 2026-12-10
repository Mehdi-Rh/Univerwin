import { Body, Controller, HttpCode, Param, Post } from '@nestjs/common';
import { zLearnerReportProgressBody, zLearnerReportProgressPath } from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { ZodPipe } from '../../shared/validation/zod.pipe.js';
import { Permission } from '../auth/access.decorators.js';
import { CurrentSession } from '../auth/current-session.js';
import type { Session } from '../auth/session.store.js';
import { ProgressService, type ProgressAnswer, type ProgressBody } from './progress.service.js';

type ProgressPath = z.infer<typeof zLearnerReportProgressPath>;

/**
 * The progress API: `POST /v1/videos/:videoId/progress`. The player calls it about every 15 seconds.
 * Only receives the request, checks it, and calls ProgressService. No rules here.
 */
@Controller('v1/videos')
export class ProgressController {
  constructor(private readonly progress: ProgressService) {}

  /**
   * Saves one progress report (position and clientSeq in the body). Learners only.
   * Answers 200 with the new state, or 409 'quiz_not_answered' when the learner went past an unanswered quiz.
   */
  @Permission('write', 'Learning')
  @Post(':videoId/progress')
  @HttpCode(200)
  report(
    @CurrentSession() session: Session,
    @Param(new ZodPipe(zLearnerReportProgressPath)) path: ProgressPath,
    @Body(new ZodPipe(zLearnerReportProgressBody)) body: ProgressBody,
  ): Promise<ProgressAnswer> {
    return this.progress.report(session.userId, path.videoId, body);
  }
}
