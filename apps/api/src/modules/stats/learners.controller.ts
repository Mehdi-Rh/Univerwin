import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  zAdminGetCourseLearnerPath,
  zAdminListCourseLearnersPath,
  zAdminListCourseLearnersQuery,
} from '@univerwin/contracts/zod';
import type { z } from 'zod';
import type { Page } from '../../shared/pagination/cursor.js';
import { ZodPipe } from '../../shared/validation/zod.pipe.js';
import { Permission } from '../auth/access.decorators.js';
import {
  LearnersService,
  type CourseLearner,
  type LearnerDetail,
  type LearnersQuery,
} from './learners.service.js';

type LearnersPath = z.infer<typeof zAdminListCourseLearnersPath>;
type LearnerPath = z.infer<typeof zAdminGetCourseLearnerPath>;

@Controller('admin/v1/courses/:courseId/learners')
export class LearnersController {
  constructor(private readonly learners: LearnersService) {}

  @Permission('read', 'Stats')
  @Get()
  list(
    @Param(new ZodPipe(zAdminListCourseLearnersPath)) path: LearnersPath,
    @Query(new ZodPipe(zAdminListCourseLearnersQuery)) query: LearnersQuery,
  ): Promise<Page<CourseLearner>> {
    return this.learners.list(path.courseId, query);
  }

  @Permission('read', 'Stats')
  @Get(':userId')
  get(@Param(new ZodPipe(zAdminGetCourseLearnerPath)) path: LearnerPath): Promise<LearnerDetail> {
    return this.learners.detail(path.courseId, path.userId);
  }
}
