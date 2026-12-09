import { Controller, Get, Param, Query } from '@nestjs/common';
import { zAdminGetCourseStatsPath, zAdminListCoursesQuery } from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { ZodPipe } from '../../shared/validation/zod.pipe.js';
import { Permission } from '../auth/access.decorators.js';
import {
  CourseStatsService,
  type CourseList,
  type CourseListQuery,
  type CourseStats,
} from './course-stats.service.js';

type CoursePath = z.infer<typeof zAdminGetCourseStatsPath>;

@Controller('admin/v1/courses')
export class CourseStatsController {
  constructor(private readonly stats: CourseStatsService) {}

  @Permission('read', 'Stats')
  @Get()
  list(@Query(new ZodPipe(zAdminListCoursesQuery)) query: CourseListQuery): Promise<CourseList> {
    return this.stats.list(query);
  }

  @Permission('read', 'Stats')
  @Get(':courseId/stats')
  get(@Param(new ZodPipe(zAdminGetCourseStatsPath)) path: CoursePath): Promise<CourseStats> {
    return this.stats.courseStats(path.courseId);
  }
}
