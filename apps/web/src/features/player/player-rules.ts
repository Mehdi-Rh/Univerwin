import type { LearnerQuizMarker } from '@univerwin/contracts/types';
import { formatClock } from '../courses/next-action';

/** P-07: the server credits at most 2× real time, so faster speeds are not offered. */
export const SPEEDS = [1, 1.25, 1.5, 2] as const;

export const SEEK_STEP_SECONDS = 5;

/** "1,25×" (French decimal comma). */
export const speedLabel = (speed: number): string => `${String(speed).replace('.', ',')}×`;

/** Same rule as the server (A-33): validated at 90 % credited, checked without float error. */
export const isValidated = (creditedSeconds: number, durationSeconds: number): boolean =>
  durationSeconds > 0 && creditedSeconds * 10 >= durationSeconds * 9;

/** Where the player opens: `?t=` when given (kept inside what was reached), else the server's resume point (A-23). */
export function startPosition(resumeAt: number, reachable: number, requested: number | null) {
  if (requested === null || !Number.isFinite(requested)) return resumeAt;
  return Math.min(Math.max(0, requested), reachable);
}

/** Keeps a seek inside [0, limit]; `snapped` says the learner asked for more than allowed (FR-LRN-6). */
export function clampSeek(target: number, limit: number): { position: number; snapped: boolean } {
  const position = Math.min(Math.max(0, target), limit);
  return { position, snapped: target > limit };
}

/** The first quiz still to submit that playback went over between two positions (FR-LRN-7). */
export function crossedQuiz(
  markers: readonly LearnerQuizMarker[],
  from: number,
  to: number,
): LearnerQuizMarker | null {
  return (
    markers
      .filter((marker) => !marker.submitted && from <= marker.atSecond && to > marker.atSecond)
      .sort((a, b) => a.atSecond - b.atSecond)[0] ?? null
  );
}

/** Pointer position on the bar as a share of its width; reversed in right-to-left pages. */
export function pointerShare(x: number, start: number, width: number, rtl: boolean): number {
  if (width <= 0) return 0;
  const share = Math.min(Math.max(0, (x - start) / width), 1);
  return rtl ? 1 - share : share;
}

/** Slider text for screen readers (06c #11): "2:10 sur 6:30, limite atteignable 4:02". */
export function sliderText(position: number, duration: number, limit: number, free: boolean) {
  const base = `${formatClock(position)} sur ${formatClock(duration)}`;
  return free ? `${base}, avance libre` : `${base}, limite atteignable ${formatClock(limit)}`;
}

/** Position sent to the server: inside the video, in milliseconds precision. */
export const reportPosition = (time: number, duration: number): number =>
  Math.round(Math.min(Math.max(0, time), duration) * 1000) / 1000;
