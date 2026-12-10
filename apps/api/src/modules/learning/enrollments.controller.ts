import { Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { zLearnerEnrollPath, zLearnerListMyCoursesQuery } from '@univerwin/contracts/zod';
import type { z } from 'zod';
import type { Page } from '../../shared/pagination/cursor.js';
import { ZodPipe } from '../../shared/validation/zod.pipe.js';
import { Permission } from '../auth/access.decorators.js';
import { CurrentSession } from '../auth/current-session.js';
import type { Session } from '../auth/session.store.js';
import type { PageQuery } from './catalog.service.js';
import { EnrollmentsService, type Enrollment, type MyCourse } from './enrollments.service.js';

type EnrollPath = z.infer<typeof zLearnerEnrollPath>;

/**
 * The enrolment API: enrol in a course, and list "my courses".
 * Only receives the requests, checks them, and calls EnrollmentsService. No rules here.
 */
@Controller('v1')
export class EnrollmentsController {
  constructor(private readonly enrollments: EnrollmentsService) {}

  /** `POST /v1/courses/:courseId/enrollment`: enrols the learner. Learners only. Answers 200 (not 201), also when already enrolled. */
  @Permission('write', 'Learning')
  @Post('courses/:courseId/enrollment')
  @HttpCode(200)
  enroll(
    @CurrentSession() session: Session,
    @Param(new ZodPipe(zLearnerEnrollPath)) path: EnrollPath,
  ): Promise<Enrollment> {
    return this.enrollments.enroll(session.userId, path.courseId);
  }

  /** `GET /v1/me/courses`: the learner's courses ("Mes formations"), one page at a time. Learners only. */
  @Permission('read', 'Learning')
  @Get('me/courses')
  listMine(
    @CurrentSession() session: Session,
    @Query(new ZodPipe(zLearnerListMyCoursesQuery)) query: PageQuery,
  ): Promise<Page<MyCourse>> {
    return this.enrollments.listMine(session.userId, query);
  }
}
