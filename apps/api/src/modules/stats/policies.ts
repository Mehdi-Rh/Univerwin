// Stats rules (D-01…D-03, A-15…A-19). Pure: the services load the counts.

const ACTIVE_DAYS = 7;

/** D-01: the start of the rolling 7-day window. */
export function activeSince(now: Date): Date {
  return new Date(now.getTime() - ACTIVE_DAYS * 24 * 60 * 60 * 1000);
}

/** A share as an integer %, or null when nobody counts yet (contract `Percent | null`). */
export function rate(part: number, whole: number): number | null {
  return whole === 0 ? null : Math.round((part * 100) / whole);
}

/** A mean as an integer %, or null when there is nothing to average. */
export function roundedMean(value: number | null | undefined): number | null {
  return value == null ? null : Math.round(value);
}

const BUCKETS = 10;

export type DropOff = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

/** A-18: the 10 % bucket of a learner's furthest credited point; 100 % falls in the last one. */
export function dropOffBucket(creditedSeconds: number, durationSeconds: number): number {
  return Math.min(BUCKETS - 1, Math.floor((creditedSeconds * BUCKETS) / durationSeconds));
}

/** A-18: learners per bucket, so the buckets add up to the learners who started the video. */
export function dropOff(creditedSeconds: readonly number[], durationSeconds: number): DropOff {
  const buckets: DropOff = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (const credited of creditedSeconds) {
    const bucket = dropOffBucket(credited, durationSeconds);
    buckets[bucket] = (buckets[bucket] ?? 0) + 1;
  }
  return buckets;
}

export type LearnerSort = 'progress' | 'lastActivity' | 'name';

/** A cursor made for another sort key would compare a number to text: refuse it as tampered. */
export function fitsSort(sort: LearnerSort, key: string | number): boolean {
  return sort === 'progress' ? typeof key === 'number' : typeof key === 'string';
}

/** Share of the video really watched (credit, not cursor position), as an integer %. */
export function creditedPercent(creditedSeconds: number, durationSeconds: number): number {
  if (durationSeconds <= 0) return 0;
  return Math.min(100, Math.floor((creditedSeconds * 100) / durationSeconds));
}
