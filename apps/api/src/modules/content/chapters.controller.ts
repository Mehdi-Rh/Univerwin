import { Body, Controller, Delete, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import {
  zAdminCreateChapterBody,
  zAdminCreateChapterPath,
  zAdminDeleteChapterPath,
  zAdminReorderChaptersBody,
  zAdminReorderChaptersPath,
  zAdminUpdateChapterBody,
  zAdminUpdateChapterPath,
} from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { ZodPipe } from '../../shared/validation/zod.pipe.js';
import { Permission } from '../auth/access.decorators.js';
import { ChaptersService, type AdminChapter } from './chapters.service.js';

type CoursePath = z.infer<typeof zAdminCreateChapterPath>;
type ChapterPath = z.infer<typeof zAdminUpdateChapterPath>;
type TitleBody = z.infer<typeof zAdminCreateChapterBody>;
type ChapterOrderBody = z.infer<typeof zAdminReorderChaptersBody>;

@Controller('admin/v1')
export class ChaptersController {
  constructor(private readonly chapters: ChaptersService) {}

  @Permission('write', 'Content')
  @Post('courses/:courseId/chapters')
  create(
    @Param(new ZodPipe(zAdminCreateChapterPath)) path: CoursePath,
    @Body(new ZodPipe(zAdminCreateChapterBody)) body: TitleBody,
  ): Promise<AdminChapter> {
    return this.chapters.create(path.courseId, body.title);
  }

  @Permission('write', 'Content')
  @Put('courses/:courseId/chapter-order')
  @HttpCode(204)
  reorder(
    @Param(new ZodPipe(zAdminReorderChaptersPath)) path: CoursePath,
    @Body(new ZodPipe(zAdminReorderChaptersBody)) body: ChapterOrderBody,
  ): Promise<void> {
    return this.chapters.reorder(path.courseId, body.chapterIds);
  }

  @Permission('write', 'Content')
  @Patch('chapters/:chapterId')
  rename(
    @Param(new ZodPipe(zAdminUpdateChapterPath)) path: ChapterPath,
    @Body(new ZodPipe(zAdminUpdateChapterBody)) body: TitleBody,
  ): Promise<AdminChapter> {
    return this.chapters.rename(path.chapterId, body.title);
  }

  @Permission('write', 'Content')
  @Delete('chapters/:chapterId')
  @HttpCode(204)
  remove(@Param(new ZodPipe(zAdminDeleteChapterPath)) path: ChapterPath): Promise<void> {
    return this.chapters.remove(path.chapterId);
  }
}
