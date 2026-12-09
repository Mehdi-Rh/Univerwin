import { zErrorCode } from '@univerwin/contracts/zod';
import { describe, expect, it } from 'vitest';
import { problemCode, problemMessage, problemMessages, shouldRetry } from './problem-messages';

describe('problemMessages (P-11)', () => {
  it.each(zErrorCode.options)('has a French title and detail for contract code %s', (code) => {
    const message = problemMessages[code];
    expect(message).toBeDefined();
    expect(message.title.trim()).not.toBe('');
    expect(message.detail.trim()).not.toBe('');
  });

  it.each(['internal_error', 'route_not_found', 'network_error'] as const)(
    'covers the non-contract code %s',
    (code) => expect(problemMessages[code].title).not.toBe(''),
  );

  it('maps a session end to the login action', () => {
    expect(problemMessages.unauthenticated).toMatchObject({
      title: 'Session expirée',
      action: 'login',
    });
  });
});

describe('problemCode', () => {
  it.each([
    ['a problem body', { status: 404, code: 'course_not_found' }, 'course_not_found'],
    ['an API-only code', { status: 500, code: 'internal_error' }, 'internal_error'],
    ['a failed fetch', new TypeError('Failed to fetch'), 'network_error'],
    ['an unknown code', { code: 'teapot' }, 'internal_error'],
    ['a text body', 'Bad Gateway', 'internal_error'],
    ['nothing', undefined, 'internal_error'],
    ['an inherited key', { code: 'toString' }, 'internal_error'],
  ])('reads %s', (_, error, expected) => {
    expect(problemCode(error)).toBe(expected);
  });

  it('gives the message of the code', () => {
    expect(problemMessage({ code: 'quiz_not_answered' }).tone).toBe('warning');
  });
});

describe('shouldRetry', () => {
  it.each([
    [0, new TypeError('offline'), true],
    [1, { code: 'service_unavailable' }, true],
    [2, { code: 'service_unavailable' }, false],
    [0, { code: 'unauthenticated' }, false],
    [0, { code: 'course_not_found' }, false],
    [0, { code: 'validation_failed' }, false],
  ])('after %i failures of %o → %s', (count, error, expected) => {
    expect(shouldRetry(count, error)).toBe(expected);
  });
});
