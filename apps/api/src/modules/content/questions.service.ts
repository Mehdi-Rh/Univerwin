import { Inject, Injectable } from '@nestjs/common';
import type { zAdminCreateQuestionBody } from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { Clock } from '../../shared/clock.js';
import { DB } from '../../shared/db/db.provider.js';
import type { Database } from '../../shared/db/db.js';
import { newId } from '../../shared/db/uuid.js';
import { AppError, validationFailed } from '../../shared/errors/app-error.js';
import { liveQuestions, liveQuizzes } from '../../shared/live/live-content.js';
import { finalPosition, negativePosition } from './content.queries.js';
import { hasCorrectOption, isExactOrder, MAX_QUESTIONS_PER_QUIZ } from './policies.js';
import type { AdminQuiz } from './quizzes.service.js';

export type AdminQuestion = AdminQuiz['questions'][number];
type QuestionInput = z.infer<typeof zAdminCreateQuestionBody>;

const questionNotFound = () => new AppError('question_not_found', 404);

@Injectable()
export class QuestionsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly clock: Clock,
  ) {}

  async create(quizId: string, input: QuestionInput): Promise<AdminQuestion> {
    return this.db.transaction().execute(async (trx) => {
      await this.lockQuiz(trx, quizId);
      checkOptions(input);
      const live = await this.liveQuestionIds(trx, quizId);
      if (live.length >= MAX_QUESTIONS_PER_QUIZ) throw new AppError('limit_reached', 409);
      const { last } = await liveQuestions(trx)
        .select((eb) => eb.fn.coalesce(eb.fn.max('questions.position'), eb.val(-1)).as('last'))
        .where('questions.quizId', '=', quizId)
        .executeTakeFirstOrThrow();
      const id = newId();
      await trx
        .insertInto('questions')
        .values({ id, quizId, prompt: input.prompt, position: Number(last) + 1 })
        .execute();
      return { id, prompt: input.prompt, options: await insertOptions(trx, id, input.options) };
    });
  }

  async reorder(quizId: string, questionIds: string[]): Promise<void> {
    await this.db.transaction().execute(async (trx) => {
      await this.lockQuiz(trx, quizId);
      if (!isExactOrder(questionIds, await this.liveQuestionIds(trx, quizId))) {
        throw new AppError('order_mismatch', 422);
      }
      for (const position of [negativePosition, finalPosition]) {
        await trx
          .updateTable('questions')
          .set({ position: position(questionIds) })
          .where('id', 'in', questionIds)
          .execute();
      }
    });
  }

  // FR-ADM-9: old options are soft-deleted and new rows inserted; attempts keep their snapshot.
  async update(questionId: string, input: QuestionInput): Promise<AdminQuestion> {
    return this.db.transaction().execute(async (trx) => {
      await this.lockQuestion(trx, questionId);
      checkOptions(input);
      await trx
        .updateTable('questions')
        .set({ prompt: input.prompt })
        .where('id', '=', questionId)
        .execute();
      await trx
        .updateTable('options')
        .set({ deletedAt: this.clock.now() })
        .where('questionId', '=', questionId)
        .where('deletedAt', 'is', null)
        .execute();
      const options = await insertOptions(trx, questionId, input.options);
      return { id: questionId, prompt: input.prompt, options };
    });
  }

  // FR-ADM-10: hides the question; attempts keep their snapshot.
  async remove(questionId: string): Promise<void> {
    await this.db.transaction().execute(async (trx) => {
      await this.lockQuestion(trx, questionId);
      await trx
        .updateTable('questions')
        .set({ deletedAt: this.clock.now() })
        .where('id', '=', questionId)
        .execute();
    });
  }

  // Question writes lock their quiz (or question) row so two of them never pick the same positions.
  private async lockQuiz(trx: Database, quizId: string): Promise<void> {
    const quiz = await trx
      .selectFrom('quizzes')
      .select('id')
      .where('id', '=', quizId)
      .where('id', 'in', liveQuizzes(trx).select('quizzes.id'))
      .forUpdate()
      .executeTakeFirst();
    if (!quiz) throw new AppError('quiz_not_found', 404);
  }

  private async lockQuestion(trx: Database, questionId: string): Promise<void> {
    const question = await trx
      .selectFrom('questions')
      .select('id')
      .where('id', '=', questionId)
      .where('id', 'in', liveQuestions(trx).select('questions.id'))
      .forUpdate()
      .executeTakeFirst();
    if (!question) throw questionNotFound();
  }

  private async liveQuestionIds(trx: Database, quizId: string): Promise<string[]> {
    const rows = await liveQuestions(trx)
      .select('questions.id')
      .where('questions.quizId', '=', quizId)
      .execute();
    return rows.map(({ id }) => id);
  }
}

// A-08: checked after the 404 so a missing quiz or question answers first (06b check order).
function checkOptions(input: QuestionInput): void {
  if (!hasCorrectOption(input.options)) {
    throw validationFailed([
      { path: 'body.options', message: 'At least one option must be correct.' },
    ]);
  }
}

async function insertOptions(
  trx: Database,
  questionId: string,
  options: QuestionInput['options'],
): Promise<AdminQuestion['options']> {
  return trx
    .insertInto('options')
    .values(options.map((option, position) => ({ id: newId(), questionId, position, ...option })))
    .returning(['id', 'label', 'isCorrect'])
    .execute();
}
