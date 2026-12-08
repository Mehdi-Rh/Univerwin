import { describe, expect, it } from 'vitest';
import { AppError } from '../errors/app-error.js';
import { decodeCursor, encodeCursor, toPage } from './cursor.js';

const id = '0193a000-0000-7000-8000-000000000001';

describe('cursor', () => {
  it('round-trips a string or number sort key', () => {
    for (const key of ['2026-12-08 10:00:00.123456+00', 42]) {
      expect(decodeCursor(encodeCursor({ key, id }))).toEqual({ key, id });
    }
  });

  it('is opaque base64url text', () => {
    expect(encodeCursor({ key: 'x', id })).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it.each([
    ['garbage', 'not-a-cursor'],
    ['truncated', encodeCursor({ key: 'x', id }).slice(0, -6)],
    ['wrong shape', Buffer.from(JSON.stringify({ key: 'x', id })).toString('base64url')],
    ['bad id', Buffer.from(JSON.stringify(['x', 'not-a-uuid'])).toString('base64url')],
  ])('rejects a tampered cursor (%s) with 422', (_, raw) => {
    expect(() => decodeCursor(raw)).toThrow(AppError);
    try {
      decodeCursor(raw);
    } catch (error) {
      expect(error).toMatchObject({ status: 422, code: 'validation_failed' });
    }
  });

  it('gives a next cursor only when an extra row exists', () => {
    const rows = [1, 2, 3].map((n) => ({ n, id }));
    const cursorOf = (row: { n: number; id: string }) => ({ key: row.n, id: row.id });
    const full = toPage(rows, 2, cursorOf);
    expect(full.items).toHaveLength(2);
    expect(full.nextCursor && decodeCursor(full.nextCursor)).toEqual({ key: 2, id });
    expect(toPage(rows, 3, cursorOf).nextCursor).toBeNull();
  });
});
