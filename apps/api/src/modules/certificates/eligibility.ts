import { courseProgress, type ProgressItem } from '../learning/progression.js';

/**
 * FR-PRG-4, FR-PRG-7: every live ready video completed and every live required quiz passed.
 * Same counting as the progress % (deleted, not-ready and optional items ignored), so 100 % and eligible never disagree.
 * A course where nothing counts is not eligible.
 */
export function isEligible(items: readonly ProgressItem[]): boolean {
  return courseProgress(items) === 100;
}
