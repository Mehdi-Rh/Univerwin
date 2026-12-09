import { describe, expect, it } from 'vitest';
import {
  clampSeek,
  crossedQuiz,
  isValidated,
  pointerShare,
  reportPosition,
  sliderText,
  speedLabel,
  SPEEDS,
  startPosition,
} from './player-rules';

const marker = (atSecond: number, submitted = false) => ({
  quizId: `q${atSecond}`,
  atSecond,
  submitted,
});

describe('player rules', () => {
  it('offers speeds from 1× to 2× only (P-07)', () => {
    expect(SPEEDS.map(speedLabel)).toEqual(['1×', '1,25×', '1,5×', '2×']);
  });

  it.each([
    [0, 13, false],
    [11.6, 13, false],
    [11.7, 13, true],
    [351, 390, true],
    [350.9, 390, false],
    [5, 0, false],
  ])('credited %s of %s s → validated %s', (credited, duration, expected) => {
    expect(isValidated(credited, duration)).toBe(expected);
  });

  it.each([
    [204, 242, null, 204],
    [204, 242, 120, 120],
    [204, 242, 300, 242],
    [204, 242, -4, 0],
    [204, 242, Number.NaN, 204],
  ])('resume %s, reachable %s, ?t=%s → starts at %s', (resume, reachable, requested, expected) => {
    expect(startPosition(resume, reachable, requested)).toBe(expected);
  });

  it.each([
    [100, 242, 100, false],
    [242, 242, 242, false],
    [300, 242, 242, true],
    [-5, 242, 0, false],
  ])('seek to %s with limit %s → %s (snapped %s)', (target, limit, position, snapped) => {
    expect(clampSeek(target, limit)).toEqual({ position, snapped });
  });

  it('pauses at the first unsubmitted quiz that playback goes over', () => {
    const markers = [marker(250), marker(100, true), marker(200)];
    expect(crossedQuiz(markers, 190, 260)?.atSecond).toBe(200);
    expect(crossedQuiz(markers, 99, 150)).toBeNull();
    expect(crossedQuiz(markers, 200, 200.25)?.atSecond).toBe(200);
    expect(crossedQuiz(markers, 150, 200)).toBeNull();
    expect(crossedQuiz(markers, 260, 10)).toBeNull();
  });

  it.each([
    [150, 100, 200, false, 0.25],
    [150, 100, 200, true, 0.75],
    [50, 100, 200, false, 0],
    [400, 100, 200, false, 1],
    [10, 0, 0, false, 0],
  ])('pointer at %s on a bar from %s, width %s (rtl %s) → %s', (x, start, width, rtl, share) => {
    expect(pointerShare(x, start, width, rtl)).toBe(share);
  });

  it('describes the slider with its reachable limit, or free review', () => {
    expect(sliderText(130, 390, 242, false)).toBe('2:10 sur 6:30, limite atteignable 4:02');
    expect(sliderText(130, 390, 390, true)).toBe('2:10 sur 6:30, avance libre');
  });

  it('reports a position inside the video, rounded to the millisecond', () => {
    expect(reportPosition(12.34567, 45)).toBe(12.346);
    expect(reportPosition(45.2, 45)).toBe(45);
    expect(reportPosition(-1, 45)).toBe(0);
  });
});
