import { Body, Controller, Param, Post } from '@nestjs/common';
import { zLearnerSubmitAttemptBody, zLearnerSubmitAttemptPath } from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { Idempotency, IdempotencyKey } from '../../shared/idempotency/idempotency.js';
import { ZodPipe } from '../../shared/validation/zod.pipe.js';
import { Permission } from '../auth/access.decorators.js';
import { CurrentSession } from '../auth/current-session.js';
import type { Session } from '../auth/session.store.js';
import { AttemptsService, type AttemptBody, type AttemptResult } from './attempts.service.js';

type AttemptPath = z.infer<typeof zLearnerSubmitAttemptPath>;

@Controller('v1/quizzes')
export class AttemptsController {
  constructor(
    private readonly attempts: AttemptsService,
    private readonly idempotency: Idempotency,
  ) {}

  @Permission('write', 'Learning')
  @Post(':quizId/attempts')
  submit(
    @CurrentSession() session: Session,
    @Param(new ZodPipe(zLearnerSubmitAttemptPath)) path: AttemptPath,
    @IdempotencyKey() key: string,
    @Body(new ZodPipe(zLearnerSubmitAttemptBody)) body: AttemptBody,
  ): Promise<AttemptResult> {
    const scope = `${session.userId}:POST /v1/quizzes/${path.quizId}/attempts`;
    return this.idempotency.run(scope, key, body, () =>
      this.attempts.submit(session.userId, path.quizId, body),
    );
  }
}
