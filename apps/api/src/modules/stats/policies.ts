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
