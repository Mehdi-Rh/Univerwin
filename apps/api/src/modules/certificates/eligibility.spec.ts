import { describe, expect, it } from 'vitest';
import type { ProgressItem } from '../learning/progression.js';
import { isEligible } from './eligibility.js';

const video = (o: Partial<Extract<ProgressItem, { kind: 'video' }>> = {}): ProgressItem => ({
  kind: 'video',
  deleted: false,
  ready: true,
  completed: true,
  ...o,
});
const quiz = (o: Partial<Extract<ProgressItem, { kind: 'quiz' }>> = {}): ProgressItem => ({
  kind: 'quiz',
  deleted: false,
  required: true,
  passed: true,
  ...o,
});

describe('certificate eligibility @critical', () => {
  it('is eligible when every video is completed and every required quiz passed', () => {
    expect(isEligible([video(), video(), quiz()])).toBe(true);
  });

  it('is not eligible with one video short', () => {
    expect(isEligible([video(), video({ completed: false }), quiz()])).toBe(false);
  });

  it('is not eligible with one required quiz not passed', () => {
    expect(isEligible([video(), quiz({ passed: false })])).toBe(false);
  });

  it('an optional quiz not passed does not block', () => {
    expect(isEligible([video(), quiz({ required: false, passed: false })])).toBe(true);
  });

  it('ignores a deleted video and a deleted quiz', () => {
    expect(
      isEligible([
        video(),
        video({ deleted: true, completed: false }),
        quiz({ deleted: true, passed: false }),
      ]),
    ).toBe(true);
  });

  it('ignores a video that is not ready', () => {
    expect(isEligible([video(), video({ ready: false, completed: false })])).toBe(true);
  });

  it('needs videos only when the course has no required quiz', () => {
    expect(isEligible([video(), video()])).toBe(true);
    expect(isEligible([video(), video({ completed: false })])).toBe(false);
  });

  it('is not eligible when nothing counts', () => {
    expect(isEligible([video({ deleted: true })])).toBe(false);
  });
});
