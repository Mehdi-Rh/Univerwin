import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import {
  zAdminArchiveCoursePath,
  zAdminCreateCourseBody,
  zAdminDeleteCoursePath,
  zAdminGetCoursePath,
  zAdminPublishCoursePath,
  zAdminUpdateCourseBody,
  zAdminUpdateCoursePath,
} from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { ZodPipe } from '../../shared/validation/zod.pipe.js';
import { Permission } from '../auth/access.decorators.js';
import {
  CoursesService,
  type AdminCourse,
  type CreateCourseInput,
  type UpdateCourseInput,
} from './courses.service.js';

type CoursePath = z.infer<typeof zAdminGetCoursePath>;

@Controller('admin/v1/courses')
export class CoursesController {
  constructor(private readonly courses: CoursesService) {}

  @Permission('write', 'Content')
  @Post()
  create(@Body(new ZodPipe(zAdminCreateCourseBody)) body: CreateCourseInput): Promise<AdminCourse> {
    return this.courses.create(body);
  }

  @Permission('read', 'Content')
  @Get(':courseId')
  get(@Param(new ZodPipe(zAdminGetCoursePath)) path: CoursePath): Promise<AdminCourse> {
    return this.courses.get(path.courseId);
  }

  @Permission('write', 'Content')
  @Patch(':courseId')
  update(
    @Param(new ZodPipe(zAdminUpdateCoursePath)) path: CoursePath,
    @Body(new ZodPipe(zAdminUpdateCourseBody)) body: UpdateCourseInput,
  ): Promise<AdminCourse> {
    return this.courses.update(path.courseId, body);
  }

  @Permission('write', 'Content')
  @Delete(':courseId')
  @HttpCode(204)
  remove(@Param(new ZodPipe(zAdminDeleteCoursePath)) path: CoursePath): Promise<void> {
    return this.courses.remove(path.courseId);
  }

  @Permission('write', 'Content')
  @Post(':courseId/publish')
  @HttpCode(200)
  publish(@Param(new ZodPipe(zAdminPublishCoursePath)) path: CoursePath): Promise<AdminCourse> {
    return this.courses.publish(path.courseId);
  }

  @Permission('write', 'Content')
  @Post(':courseId/archive')
  @HttpCode(200)
  archive(@Param(new ZodPipe(zAdminArchiveCoursePath)) path: CoursePath): Promise<AdminCourse> {
    return this.courses.archive(path.courseId);
  }
}
