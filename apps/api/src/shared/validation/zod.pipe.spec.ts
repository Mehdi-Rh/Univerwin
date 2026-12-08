import { zLearnerGetCoursePath, zLearnerListCatalogueQuery } from '@univerwin/contracts/zod';
import { describe, expect, it } from 'vitest';
import { AppError } from '../errors/app-error.js';
import { ZodPipe } from './zod.pipe.js';

function failure(run: () => unknown): AppError {
  try {
    run();
  } catch (error) {
    if (error instanceof AppError) return error;
    throw error;
  }
  throw new Error('expected a validation failure');
}

describe('ZodPipe', () => {
  it('returns the parsed value with defaults applied', () => {
    const pipe = new ZodPipe(zLearnerListCatalogueQuery);
    expect(pipe.transform({}, { type: 'query' })).toEqual({ limit: 20 });
  });

  it('turns numeric query strings into numbers', () => {
    const pipe = new ZodPipe(zLearnerListCatalogueQuery);
    expect(pipe.transform({ limit: '5' }, { type: 'query' })).toEqual({ limit: 5 });
  });

  it('prefixes each issue path with where the input came from', () => {
    const error = failure(() =>
      new ZodPipe(zLearnerGetCoursePath).transform({ courseId: 'nope' }, { type: 'param' }),
    );
    expect(error.status).toBe(422);
    expect(error.code).toBe('validation_failed');
    expect(error.extensions.errors?.map((e) => e.path)).toEqual(['path.courseId']);
  });
});
