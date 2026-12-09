import { Body, Controller, HttpCode, Param, Post } from '@nestjs/common';
import { zLearnerReportProgressBody, zLearnerReportProgressPath } from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { ZodPipe } from '../../shared/validation/zod.pipe.js';
import { Permission } from '../auth/access.decorators.js';
import { CurrentSession } from '../auth/current-session.js';
import type { Session } from '../auth/session.store.js';
import { ProgressService, type ProgressAnswer, type ProgressBody } from './progress.service.js';

type ProgressPath = z.infer<typeof zLearnerReportProgressPath>;

@Controller('v1/videos')
export class ProgressController {
  constructor(private readonly progress: ProgressService) {}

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
