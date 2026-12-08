import { STATUS_CODES } from 'node:http';
import { HttpException } from '@nestjs/common';
import { AppError, validationFailed, type ProblemExtensions } from './app-error.js';
import type { ErrorCode } from './error-codes.js';

// Outside the contract enum: no contract route answers them, but the body must still carry a code.
type KernelCode = 'route_not_found' | 'internal_error';

export interface Problem extends ProblemExtensions {
  type: string;
  title: string;
  status: number;
  code: ErrorCode | KernelCode;
}

function problem(
  code: Problem['code'],
  status: number,
  extensions: ProblemExtensions = {},
): Problem {
  return {
    type: 'about:blank',
    title: STATUS_CODES[status] ?? 'Error',
    status,
    code,
    ...extensions,
  };
}

// Nest raises these itself (unknown route, unreadable JSON body, too large body).
function fromHttpException(exception: HttpException): Problem | undefined {
  const status = exception.getStatus();
  if (status === 404) return problem('route_not_found', 404);
  if (status === 400 || status === 413 || status === 415) {
    const error = validationFailed([{ path: 'body', message: exception.message }]);
    return problem(error.code, error.status, error.extensions);
  }
  return undefined;
}

export function toProblem(exception: unknown): Problem {
  if (exception instanceof AppError) {
    return problem(exception.code, exception.status, exception.extensions);
  }
  if (exception instanceof HttpException) {
    const known = fromHttpException(exception);
    if (known) return known;
  }
  return problem('internal_error', 500);
}
