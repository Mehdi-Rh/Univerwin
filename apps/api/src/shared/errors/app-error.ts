import type { zErrorCode } from '@univerwin/contracts/zod';
import type { z } from 'zod';

export type ErrorCode = z.infer<typeof zErrorCode>;

export interface ValidationIssue {
  path: string;
  message: string;
}

export interface PublishBlocker {
  reason: 'video_not_ready' | 'course_empty' | 'chapter_empty';
  chapterId?: string;
  videoId?: string;
}

// The typed problem extensions of the contract's Problem model.
export interface ProblemExtensions {
  errors?: ValidationIssue[];
  blockers?: PublishBlocker[];
  quizId?: string;
  creditedSeconds?: number;
}

// The one business exception (R-API-06): every expected failure carries a stable contract code.
export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly status: number,
    readonly extensions: ProblemExtensions = {},
  ) {
    super(code);
    this.name = 'AppError';
  }
}

export function validationFailed(errors: ValidationIssue[]): AppError {
  return new AppError('validation_failed', 422, { errors });
}
