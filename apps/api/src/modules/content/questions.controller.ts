import { Body, Controller, Delete, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import {
  zAdminCreateQuestionBody,
  zAdminCreateQuestionPath,
  zAdminDeleteQuestionPath,
  zAdminReorderQuestionsBody,
  zAdminReorderQuestionsPath,
  zAdminUpdateQuestionBody,
  zAdminUpdateQuestionPath,
} from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { ZodPipe } from '../../shared/validation/zod.pipe.js';
import { Permission } from '../auth/access.decorators.js';
import { QuestionsService, type AdminQuestion } from './questions.service.js';

type QuizPath = z.infer<typeof zAdminCreateQuestionPath>;
type QuestionPath = z.infer<typeof zAdminUpdateQuestionPath>;
type QuestionBody = z.infer<typeof zAdminCreateQuestionBody>;
type QuestionOrderBody = z.infer<typeof zAdminReorderQuestionsBody>;

@Controller('admin/v1')
export class QuestionsController {
  constructor(private readonly questions: QuestionsService) {}

  @Permission('write', 'Content')
  @Post('quizzes/:quizId/questions')
  create(
    @Param(new ZodPipe(zAdminCreateQuestionPath)) path: QuizPath,
    @Body(new ZodPipe(zAdminCreateQuestionBody)) body: QuestionBody,
  ): Promise<AdminQuestion> {
    return this.questions.create(path.quizId, body);
  }

  @Permission('write', 'Content')
  @Put('quizzes/:quizId/question-order')
  @HttpCode(204)
  reorder(
    @Param(new ZodPipe(zAdminReorderQuestionsPath)) path: QuizPath,
    @Body(new ZodPipe(zAdminReorderQuestionsBody)) body: QuestionOrderBody,
  ): Promise<void> {
    return this.questions.reorder(path.quizId, body.questionIds);
  }

  @Permission('write', 'Content')
  @Patch('questions/:questionId')
  update(
    @Param(new ZodPipe(zAdminUpdateQuestionPath)) path: QuestionPath,
    @Body(new ZodPipe(zAdminUpdateQuestionBody)) body: QuestionBody,
  ): Promise<AdminQuestion> {
    return this.questions.update(path.questionId, body);
  }

  @Permission('write', 'Content')
  @Delete('questions/:questionId')
  @HttpCode(204)
  remove(@Param(new ZodPipe(zAdminDeleteQuestionPath)) path: QuestionPath): Promise<void> {
    return this.questions.remove(path.questionId);
  }
}
