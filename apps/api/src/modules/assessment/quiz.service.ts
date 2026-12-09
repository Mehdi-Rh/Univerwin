import { Inject, Injectable } from '@nestjs/common';
import type { zLearnerQuiz } from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { DB } from '../../shared/db/db.provider.js';
import type { Database } from '../../shared/db/db.js';
import { openQuiz, quizQuestions, quizResult } from './quiz.queries.js';

export type LearnerQuiz = z.infer<typeof zLearnerQuiz>;

@Injectable()
export class QuizService {
  constructor(@Inject(DB) private readonly db: Database) {}

  // FR-LRN-9, R-AU-05: questions and options without correctness, plus my best score.
  async get(userId: string, quizId: string): Promise<LearnerQuiz> {
    const { enrollmentId, ...quiz } = await openQuiz(this.db, userId, quizId);
    const questions = await quizQuestions(this.db, quizId);
    const { bestScore, passed } = await quizResult(this.db, enrollmentId, quizId);
    return {
      ...quiz,
      bestScore,
      passed,
      questions: questions.map(({ id, prompt, options }) => ({
        id,
        prompt,
        options: options.map((option) => ({ id: option.id, label: option.label })),
      })),
    };
  }
}
