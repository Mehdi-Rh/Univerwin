import { Controller, Get, Query } from '@nestjs/common';
import { zAdminListCoursesQuery } from '@univerwin/contracts/zod';
import { ZodPipe } from '../../shared/validation/zod.pipe.js';
import { Permission } from '../auth/access.decorators.js';
import {
  CourseStatsService,
  type CourseList,
  type CourseListQuery,
} from './course-stats.service.js';

@Controller('admin/v1/courses')
export class CourseStatsController {
  constructor(private readonly stats: CourseStatsService) {}

  @Permission('read', 'Stats')
  @Get()
  list(@Query(new ZodPipe(zAdminListCoursesQuery)) query: CourseListQuery): Promise<CourseList> {
    return this.stats.list(query);
  }
}
