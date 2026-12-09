import { describe, expect, it } from 'vitest';
import {
  activeSince,
  creditedPercent,
  dropOff,
  dropOffBucket,
  fitsSort,
  rate,
  roundedMean,
} from './policies.js';

describe('stats policies', () => {
  it('starts the active window exactly 7 days back (D-01)', () => {
    expect(activeSince(new Date('2026-12-09T12:00:00Z'))).toEqual(new Date('2026-12-02T12:00:00Z'));
  });

  it.each([
    [1, 3, 33],
    [2, 3, 67],
    [3, 3, 100],
    [0, 4, 0],
    [0, 0, null],
  ])('rate(%i, %i) = %s', (part, whole, expected) => {
    expect(rate(part, whole)).toBe(expected);
  });

  it.each([
    [92.857, 93],
    [null, null],
    [undefined, null],
  ])('roundedMean(%s) = %s', (value, expected) => {
    expect(roundedMean(value)).toBe(expected);
  });

  it.each([
    [0, 0],
    [5.999, 0],
    [6, 1],
    [53.9, 8],
    [54, 9],
    [60, 9],
  ])('puts %s s of a 60 s video in bucket %i (A-18)', (credited, bucket) => {
    expect(dropOffBucket(credited, 60)).toBe(bucket);
  });

  it('counts learners per bucket; the buckets add up to the learners who started', () => {
    const buckets = dropOff([0, 10, 35, 60, 59], 60);
    expect(buckets).toEqual([1, 1, 0, 0, 0, 1, 0, 0, 0, 2]);
    expect(buckets.reduce((sum, n) => sum + n, 0)).toBe(5);
    expect(dropOff([], 60)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it.each([
    ['progress', 42, true],
    ['progress', 'Ana', false],
    ['name', 'Ana', true],
    ['name', 42, false],
    ['lastActivity', '2026-12-01 09:00:00+00', true],
    ['lastActivity', 7, false],
  ] as const)('a %s cursor with key %s fits: %s', (sort, key, fits) => {
    expect(fitsSort(sort, key)).toBe(fits);
  });

  it.each([
    [30, 60, 50],
    [59.9, 60, 99],
    [75, 60, 100],
    [10, 0, 0],
  ])('credited %s s of %s s is %i %%', (credited, duration, percent) => {
    expect(creditedPercent(credited, duration)).toBe(percent);
  });
});
