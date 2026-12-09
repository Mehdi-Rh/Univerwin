import { Body, Controller, Delete, HttpCode, Param, Patch, Post } from '@nestjs/common';
import {
  zAdminCreateQuizBody,
  zAdminCreateQuizPath,
  zAdminDeleteQuizPath,
  zAdminUpdateQuizBody,
  zAdminUpdateQuizPath,
} from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { ZodPipe } from '../../shared/validation/zod.pipe.js';
import { Permission } from '../auth/access.decorators.js';
import { QuizzesService, type AdminQuiz } from './quizzes.service.js';

type ChapterPath = z.infer<typeof zAdminCreateQuizPath>;
type QuizPath = z.infer<typeof zAdminUpdateQuizPath>;
type CreateBody = z.infer<typeof zAdminCreateQuizBody>;
type UpdateBody = z.infer<typeof zAdminUpdateQuizBody>;

@Controller('admin/v1')
export class QuizzesController {
  constructor(private readonly quizzes: QuizzesService) {}

  @Permission('write', 'Content')
  @Post('chapters/:chapterId/quizzes')
  create(
    @Param(new ZodPipe(zAdminCreateQuizPath)) path: ChapterPath,
    @Body(new ZodPipe(zAdminCreateQuizBody)) body: CreateBody,
  ): Promise<AdminQuiz> {
    return this.quizzes.create(path.chapterId, body);
  }

  @Permission('write', 'Content')
  @Patch('quizzes/:quizId')
  update(
    @Param(new ZodPipe(zAdminUpdateQuizPath)) path: QuizPath,
    @Body(new ZodPipe(zAdminUpdateQuizBody)) body: UpdateBody,
  ): Promise<AdminQuiz> {
    return this.quizzes.update(path.quizId, body);
  }

  @Permission('write', 'Content')
  @Delete('quizzes/:quizId')
  @HttpCode(204)
  remove(@Param(new ZodPipe(zAdminDeleteQuizPath)) path: QuizPath): Promise<void> {
    return this.quizzes.remove(path.quizId);
  }
}
