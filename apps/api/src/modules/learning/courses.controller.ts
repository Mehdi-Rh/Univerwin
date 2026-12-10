import { Controller, Get, Param } from '@nestjs/common';
import { zLearnerGetCoursePath } from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { ZodPipe } from '../../shared/validation/zod.pipe.js';
import { Permission } from '../auth/access.decorators.js';
import { CurrentSession } from '../auth/current-session.js';
import type { Session } from '../auth/session.store.js';
import { CoursesService, type CourseOutline } from './courses.service.js';

type CoursePath = z.infer<typeof zLearnerGetCoursePath>;

/**
 * The course page API: `GET /v1/courses/:courseId`.
 * Only receives the request, checks it, and calls CoursesService. No rules here.
 */
@Controller('v1/courses')
export class CoursesController {
  constructor(private readonly courses: CoursesService) {}

  /** Returns one course with its chapters, videos and quizzes. Learners only. The course id must be a valid UUID. */
  @Permission('read', 'Learning')
  @Get(':courseId')
  get(
    @CurrentSession() session: Session,
    @Param(new ZodPipe(zLearnerGetCoursePath)) path: CoursePath,
  ): Promise<CourseOutline> {
    return this.courses.get(session.userId, path.courseId);
  }
}
