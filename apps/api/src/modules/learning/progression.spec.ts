import { describe, expect, it } from 'vitest';
import {
  applyReport,
  courseProgress,
  type ProgressItem,
  type ProgressState,
  type QuizGate,
  type VideoRules,
} from './progression.js';

// Tests progression.ts: the anti-skip rules (applyReport) and the course progress % (courseProgress).
// Unit test: it tests pure functions only. No database, no Docker. Fast.
// "@critical" in a name: these tests also run in CI on every push (pnpm test:critical).

// Test time helpers: t0 is a fixed start time; at(s) is t0 plus s seconds.
const t0 = new Date('2026-12-09T10:00:00.000Z');
const at = (seconds: number) => new Date(t0.getTime() + seconds * 1000);
/** Makes the video rules: length (default 600 s = 10 min) and in-video quizzes. */
const video = (durationSeconds = 600, quizGates: QuizGate[] = []): VideoRules => ({
  durationSeconds,
  quizGates,
});
/** Makes a saved progress state: nothing watched, last report at t0, seq 1. Change fields with `overrides`. */
const state = (overrides: Partial<ProgressState> = {}): ProgressState => ({
  lastPosition: 0,
  creditedSeconds: 0,
  lastSeq: 1,
  lastReportAt: t0,
  completedAt: null,
  ...overrides,
});

describe('applyReport @critical', () => {
  it('credits at most 2x the real elapsed time (brief: 15 s elapsed, +10 min claimed → 30 s)', () => {
    const { state: next, outcome } = applyReport(
      state(),
      { position: 600, clientSeq: 2 },
      at(15),
      video(),
    );
    expect(next.creditedSeconds).toBe(30);
    expect(next.lastPosition).toBe(600);
    expect(next.lastSeq).toBe(2);
    expect(next.lastReportAt).toEqual(at(15));
    expect(outcome).toEqual({ kind: 'credited' });
  });

  it('credits the real progress when it is under the 2x limit', () => {
    const { state: next } = applyReport(
      state({ creditedSeconds: 30, lastPosition: 30 }),
      { position: 45, clientSeq: 2 },
      at(15),
      video(),
    );
    expect(next.creditedSeconds).toBe(45);
  });

  it('ignores a duplicate seq and leaves the state unchanged', () => {
    const before = state({ creditedSeconds: 30, lastPosition: 30, lastSeq: 5 });
    const result = applyReport(before, { position: 60, clientSeq: 5 }, at(15), video());
    expect(result.outcome).toEqual({ kind: 'ignored' });
    expect(result.state).toBe(before);
  });

  it('ignores an older seq and leaves the state unchanged', () => {
    const before = state({ creditedSeconds: 30, lastPosition: 30, lastSeq: 5 });
    const result = applyReport(before, { position: 60, clientSeq: 4 }, at(15), video());
    expect(result.outcome).toEqual({ kind: 'ignored' });
    expect(result.state).toEqual(state({ creditedSeconds: 30, lastPosition: 30, lastSeq: 5 }));
  });

  it('never loses credit on a backwards position, but moves the resume point', () => {
    const { state: next, outcome } = applyReport(
      state({ creditedSeconds: 120, lastPosition: 120 }),
      { position: 40, clientSeq: 2 },
      at(15),
      video(),
    );
    expect(next.creditedSeconds).toBe(120);
    expect(next.lastPosition).toBe(40);
    expect(outcome).toEqual({ kind: 'credited' });
  });

  it('completes the video at exactly 90 % (13 s video: 0.9 × 13 is 11.700000000000001 in floats)', () => {
    const { state: next } = applyReport(
      state(),
      { position: 11.7, clientSeq: 2 },
      at(15),
      video(13),
    );
    expect(next.creditedSeconds).toBe(11.7);
    expect(next.completedAt).toEqual(at(15));
  });

  it('does not complete the video at 89.9 %', () => {
    const { state: next } = applyReport(
      state({ creditedSeconds: 80 }),
      { position: 89.9, clientSeq: 2 },
      at(15),
      video(100),
    );
    expect(next.creditedSeconds).toBeCloseTo(89.9);
    expect(next.completedAt).toBeNull();
  });

  it('keeps completion forever once reached', () => {
    const completedAt = at(-60);
    const { state: next } = applyReport(
      state({ creditedSeconds: 95, lastPosition: 95, completedAt }),
      { position: 5, clientSeq: 2 },
      at(15),
      video(100),
    );
    expect(next.completedAt).toBe(completedAt);
  });

  it('caps credit at an unsubmitted quiz and answers quiz_not_answered', () => {
    const gates = [{ quizId: 'q120', atSecond: 120, submitted: false }];
    const { state: next, outcome } = applyReport(
      state({ creditedSeconds: 100, lastPosition: 100 }),
      { position: 200, clientSeq: 2 },
      at(300),
      video(600, gates),
    );
    expect(next.creditedSeconds).toBe(120);
    expect(next.lastPosition).toBe(120);
    expect(outcome).toEqual({ kind: 'quiz_not_answered', quizId: 'q120', atSecond: 120 });
  });

  it('stops at the first unsubmitted quiz when several are passed', () => {
    const gates = [
      { quizId: 'q150', atSecond: 150, submitted: false },
      { quizId: 'q30', atSecond: 30, submitted: true },
      { quizId: 'q120', atSecond: 120, submitted: false },
    ];
    const { outcome } = applyReport(
      state({ creditedSeconds: 100, lastPosition: 100 }),
      { position: 200, clientSeq: 2 },
      at(300),
      video(600, gates),
    );
    expect(outcome).toEqual({ kind: 'quiz_not_answered', quizId: 'q120', atSecond: 120 });
  });

  it('lets a report sit exactly on an unsubmitted quiz second', () => {
    const gates = [{ quizId: 'q120', atSecond: 120, submitted: false }];
    const { state: next, outcome } = applyReport(
      state({ creditedSeconds: 100, lastPosition: 100 }),
      { position: 120, clientSeq: 2 },
      at(15),
      video(600, gates),
    );
    expect(next.creditedSeconds).toBe(120);
    expect(outcome).toEqual({ kind: 'credited' });
  });

  it('does not cap at a submitted quiz', () => {
    const gates = [{ quizId: 'q120', atSecond: 120, submitted: true }];
    const { state: next, outcome } = applyReport(
      state({ creditedSeconds: 100, lastPosition: 100 }),
      { position: 200, clientSeq: 2 },
      at(300),
      video(600, gates),
    );
    expect(next.creditedSeconds).toBe(200);
    expect(outcome).toEqual({ kind: 'credited' });
  });

  it('never lowers credit already past a quiz that is not submitted', () => {
    const gates = [{ quizId: 'q120', atSecond: 120, submitted: false }];
    const { state: next } = applyReport(
      state({ creditedSeconds: 150, lastPosition: 150 }),
      { position: 200, clientSeq: 2 },
      at(15),
      video(600, gates),
    );
    expect(next.creditedSeconds).toBe(150);
  });

  it('first report only sets the baseline and credits nothing', () => {
    const { state: next, outcome } = applyReport(
      null,
      { position: 42, clientSeq: 7 },
      at(15),
      video(),
    );
    expect(next).toEqual({
      lastPosition: 42,
      creditedSeconds: 0,
      lastSeq: 7,
      lastReportAt: at(15),
      completedAt: null,
    });
    expect(outcome).toEqual({ kind: 'credited' });
  });

  it('credits nothing on zero elapsed time', () => {
    const { state: next } = applyReport(state(), { position: 60, clientSeq: 2 }, t0, video());
    expect(next.creditedSeconds).toBe(0);
  });

  it('credits nothing on negative elapsed time (clock skew) and keeps the later report time', () => {
    const { state: next } = applyReport(
      state({ lastReportAt: at(30) }),
      { position: 60, clientSeq: 2 },
      at(10),
      video(),
    );
    expect(next.creditedSeconds).toBe(0);
    expect(next.lastReportAt).toEqual(at(30));
  });

  it('credits up to 2x a long pause (accepted per 06a: 5 min pause, 10 min jump)', () => {
    const { state: next } = applyReport(state(), { position: 600, clientSeq: 2 }, at(300), video());
    expect(next.creditedSeconds).toBe(600);
  });
});

describe('courseProgress @critical', () => {
  // Helpers: v() makes a ready video not completed; q() makes a required quiz not passed.
  const v = (overrides: Partial<{ deleted: boolean; ready: boolean; completed: boolean }> = {}) =>
    ({ kind: 'video', deleted: false, ready: true, completed: false, ...overrides }) as const;
  const q = (overrides: Partial<{ deleted: boolean; required: boolean; passed: boolean }> = {}) =>
    ({ kind: 'quiz', deleted: false, required: true, passed: false, ...overrides }) as const;

  it('counts completed videos and passed required quizzes (A-14)', () => {
    const items: ProgressItem[] = [v({ completed: true }), v(), q({ passed: true }), q()];
    expect(courseProgress(items)).toBe(50);
  });

  it('ignores deleted and not-ready items', () => {
    const items: ProgressItem[] = [
      v({ completed: true }),
      v(),
      v({ deleted: true }),
      v({ ready: false }),
      q({ deleted: true }),
    ];
    expect(courseProgress(items)).toBe(50);
  });

  it('counts only required quizzes', () => {
    const items: ProgressItem[] = [v({ completed: true }), q({ required: false })];
    expect(courseProgress(items)).toBe(100);
  });

  it('rounds down so 100 % means everything is done', () => {
    const items: ProgressItem[] = [
      ...Array.from({ length: 199 }, () => v({ completed: true })),
      v(),
    ];
    expect(courseProgress(items)).toBe(99);
  });

  it('is 0 when nothing counts', () => {
    expect(courseProgress([])).toBe(0);
    expect(courseProgress([v({ deleted: true })])).toBe(0);
  });
});
