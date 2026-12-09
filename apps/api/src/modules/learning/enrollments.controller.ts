import { Controller, HttpCode, Param, Post } from '@nestjs/common';
import { zLearnerEnrollPath } from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { ZodPipe } from '../../shared/validation/zod.pipe.js';
import { Permission } from '../auth/access.decorators.js';
import { CurrentSession } from '../auth/current-session.js';
import type { Session } from '../auth/session.store.js';
import { EnrollmentsService, type Enrollment } from './enrollments.service.js';

type EnrollPath = z.infer<typeof zLearnerEnrollPath>;

@Controller('v1')
export class EnrollmentsController {
  constructor(private readonly enrollments: EnrollmentsService) {}

  @Permission('write', 'Learning')
  @Post('courses/:courseId/enrollment')
  @HttpCode(200)
  enroll(
    @CurrentSession() session: Session,
    @Param(new ZodPipe(zLearnerEnrollPath)) path: EnrollPath,
  ): Promise<Enrollment> {
    return this.enrollments.enroll(session.userId, path.courseId);
  }
}
