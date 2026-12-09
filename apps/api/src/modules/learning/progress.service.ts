import { Inject, Injectable } from '@nestjs/common';
import type { zLearnerProgressReport, zLearnerProgressState } from '@univerwin/contracts/zod';
import type { Transaction } from 'kysely';
import type { z } from 'zod';
import { Clock } from '../../shared/clock.js';
import { DB } from '../../shared/db/db.provider.js';
import type { Database } from '../../shared/db/db.js';
import type { DB as Tables } from '../../shared/db/types.js';
import { newId } from '../../shared/db/uuid.js';
import { AppError, validationFailed } from '../../shared/errors/app-error.js';
import { CertificatesService } from '../certificates/certificates.service.js';
import { learnerVideo, quizGates } from './playback.queries.js';
import {
  applyReport,
  type ProgressReport,
  type ProgressState,
  type ReportResult,
  type VideoRules,
} from './progression.js';

export type ProgressBody = z.infer<typeof zLearnerProgressReport>;
export type ProgressAnswer = z.infer<typeof zLearnerProgressState>;

interface Saved {
  before: ProgressState | null;
  result: ReportResult;
}

@Injectable()
export class ProgressService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly clock: Clock,
    private readonly certificates: CertificatesService,
  ) {}

  // FR-PRG-1…6: the position only orders and caps; credit comes from server time (progression.ts).
  async report(userId: string, videoId: string, report: ProgressBody): Promise<ProgressAnswer> {
    const video = await learnerVideo(this.db, userId, videoId);
    if (report.position > video.durationSeconds) {
      throw validationFailed([
        { path: 'body.position', message: `Must be at most ${video.durationSeconds}` },
      ]);
    }

    const { before, result } = await this.db.transaction().execute(async (trx) => {
      const now = this.clock.now();
      const rules = {
        durationSeconds: video.durationSeconds,
        quizGates: await quizGates(trx, video.enrollmentId, videoId),
      };
      const saved = await this.save(trx, video.enrollmentId, videoId, report, now, rules);
      if (saved.result.outcome.kind !== 'ignored') {
        await trx
          .updateTable('enrollments')
          .set({ lastActivityAt: now })
          .where('id', '=', video.enrollmentId)
          .execute();
      }
      return saved;
    });

    const { state, outcome } = result;
    if (before?.completedAt == null && state.completedAt !== null) {
      await this.certificates.checkAndEnqueue(video.enrollmentId);
    }
    if (outcome.kind === 'quiz_not_answered') {
      throw new AppError('quiz_not_answered', 409, {
        quizId: outcome.quizId,
        creditedSeconds: state.creditedSeconds,
      });
    }
    return {
      lastPosition: state.lastPosition,
      creditedSeconds: state.creditedSeconds,
      completed: state.completedAt !== null,
    };
  }

  // A-29: no row = this report is the baseline. The row lock serialises concurrent reports (NFR-REL-1).
  private async save(
    trx: Transaction<Tables>,
    enrollmentId: string,
    videoId: string,
    report: ProgressReport,
    now: Date,
    rules: VideoRules,
  ): Promise<Saved> {
    const locked = () =>
      trx
        .selectFrom('videoProgress')
        .select(['lastPosition', 'creditedSeconds', 'lastSeq', 'lastReportAt', 'completedAt'])
        .where('enrollmentId', '=', enrollmentId)
        .where('videoId', '=', videoId)
        .forUpdate();

    let before = await locked().executeTakeFirst();
    if (!before) {
      const baseline = applyReport(null, report, now, rules);
      const inserted = await trx
        .insertInto('videoProgress')
        .values({ id: newId(), enrollmentId, videoId, ...baseline.state })
        .onConflict((oc) => oc.columns(['enrollmentId', 'videoId']).doNothing())
        .returning('id')
        .executeTakeFirst();
      if (inserted) return { before: null, result: baseline };
      // A concurrent report created the row first: it was the baseline, this one is a normal report.
      before = await locked().executeTakeFirstOrThrow();
    }

    const result = applyReport(before, report, now, rules);
    if (result.outcome.kind !== 'ignored') {
      await trx
        .updateTable('videoProgress')
        .set(result.state)
        .where('enrollmentId', '=', enrollmentId)
        .where('videoId', '=', videoId)
        .execute();
    }
    return { before, result };
  }
}
