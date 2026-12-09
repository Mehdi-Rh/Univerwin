import { Inject, Injectable } from '@nestjs/common';
import type { zLearnerAttemptRequest, zLearnerAttemptResult } from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { Clock } from '../../shared/clock.js';
import { DB } from '../../shared/db/db.provider.js';
import type { Database } from '../../shared/db/db.js';
import { newId } from '../../shared/db/uuid.js';
import { AppError } from '../../shared/errors/app-error.js';
import { CertificatesService } from '../certificates/certificates.service.js';
import { answersMatch, clampStartedAt } from './policies.js';
import { openQuiz, quizQuestions, quizResult } from './quiz.queries.js';
import { buildSnapshot, score, toLearnerResult } from './scoring.js';

export type AttemptBody = z.infer<typeof zLearnerAttemptRequest>;
export type AttemptResult = z.infer<typeof zLearnerAttemptResult>;

@Injectable()
export class AttemptsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly clock: Clock,
    private readonly certificates: CertificatesService,
  ) {}

  // FR-LRN-9, R-DB-08: scored on the server from live rows; the attempt keeps its own snapshot.
  async submit(userId: string, quizId: string, body: AttemptBody): Promise<AttemptResult> {
    const quiz = await openQuiz(this.db, userId, quizId);
    const result = await this.db.transaction().execute(async (trx) => {
      const questions = await quizQuestions(trx, quizId);
      if (!answersMatch(questions, body.answers)) throw new AppError('answers_mismatch', 422);
      const now = this.clock.now();
      const snapshot = buildSnapshot({ ...quiz, questions }, body.answers);
      const scored = score(snapshot);
      const attemptId = newId();
      await trx
        .insertInto('quizAttempts')
        .values({
          id: attemptId,
          enrollmentId: quiz.enrollmentId,
          quizId,
          ...scored,
          snapshot: JSON.stringify(snapshot),
          startedAt: clampStartedAt(new Date(body.startedAt), now),
          submittedAt: now,
        })
        .execute();
      await trx
        .updateTable('enrollments')
        .set({ lastActivityAt: now })
        .where('id', '=', quiz.enrollmentId)
        .execute();
      const { bestScore } = await quizResult(trx, quiz.enrollmentId, quizId);
      return {
        attemptId,
        ...scored,
        bestScore: bestScore ?? scored.score,
        questions: toLearnerResult(snapshot),
      };
    });
    // FR-LRN-12: a passed required quiz may finish the course; the job re-checks and never issues twice.
    if (quiz.required && result.passed) await this.certificates.checkAndEnqueue(quiz.enrollmentId);
    return result;
  }
}
