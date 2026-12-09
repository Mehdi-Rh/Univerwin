import { Controller, Get, Param } from '@nestjs/common';
import { zLearnerGetQuizPath } from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { ZodPipe } from '../../shared/validation/zod.pipe.js';
import { Permission } from '../auth/access.decorators.js';
import { CurrentSession } from '../auth/current-session.js';
import type { Session } from '../auth/session.store.js';
import { QuizService, type LearnerQuiz } from './quiz.service.js';

type QuizPath = z.infer<typeof zLearnerGetQuizPath>;

@Controller('v1/quizzes')
export class QuizController {
  constructor(private readonly quizzes: QuizService) {}

  @Permission('read', 'Learning')
  @Get(':quizId')
  get(
    @CurrentSession() session: Session,
    @Param(new ZodPipe(zLearnerGetQuizPath)) path: QuizPath,
  ): Promise<LearnerQuiz> {
    return this.quizzes.get(session.userId, path.quizId);
  }
}
