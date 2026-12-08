import { describe, expect, it } from 'vitest';
import { expectedFor } from './matrix.js';

describe('matrix access legend @critical', () => {
  it.each([
    ['public', ['ok', 'ok', 'ok']],
    ['user', [401, 'ok', 'ok']],
    ['learner', [401, 'ok', 403]],
    ['admin', [401, 403, 'ok']],
  ] as const)('%s route → anonymous, learner, admin', (access, outcomes) => {
    const got = (['anonymous', 'learner', 'admin'] as const).map((caller) => {
      const expected = expectedFor(access, caller);
      return expected === 'ok' ? 'ok' : expected.status;
    });
    expect(got).toEqual(outcomes);
  });
});
