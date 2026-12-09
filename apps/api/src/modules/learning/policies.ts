import type { ErrorCode } from '../../shared/errors/app-error.js';
import { READ_URL_SECONDS } from '../../shared/storage/storage.js';

// R-AU-04: the learner data rules (published, enrolled, D-04), pure so they are tested alone.

export type LearnerStatus = 'published' | 'archived';

export interface CourseState {
  status: string;
  deletedAt: Date | null;
}

/** Statuses a learner can ever see: the catalogue lists `published`, enrolled learners also keep `archived`. */
export const CATALOGUE_STATUS = 'published';
export const ENROLLED_STATUSES: readonly LearnerStatus[] = ['published', 'archived'];

export function isEnrolled(enrollment: { id: string } | null | undefined): boolean {
  return enrollment != null;
}

// D-04: drafts and deleted courses never show; an archived course only to learners already enrolled.
export function isVisible<C extends CourseState>(
  course: C,
  enrollment: { id: string } | null | undefined,
): course is C & { status: LearnerStatus } {
  if (course.deletedAt !== null) return false;
  if (course.status === CATALOGUE_STATUS) return true;
  return course.status === 'archived' && isEnrolled(enrollment);
}

// 06b: missing, deleted or draft → 404 (never reveal a draft); archived → 409 (D-04, no new enrolment).
export function enrollmentRefusal(
  course: CourseState | undefined,
): Extract<ErrorCode, 'course_not_found' | 'course_not_published'> | null {
  if (!course || course.deletedAt !== null || course.status === 'draft') return 'course_not_found';
  return course.status === CATALOGUE_STATUS ? null : 'course_not_published';
}

// 06b: a video whose course the learner can't see answers 404 (never reveal a draft); visible but not enrolled → 403.
export function videoRefusal(
  course: CourseState | undefined,
  enrollment: { id: string } | null | undefined,
): Extract<ErrorCode, 'video_not_found' | 'not_enrolled'> | null {
  if (!course || !isVisible(course, enrollment)) return 'video_not_found';
  return isEnrolled(enrollment) ? null : 'not_enrolled';
}

// R-ED-05: short-lived, but long enough to watch the whole video at normal speed with pauses.
export function playbackUrlSeconds(durationSeconds: number): number {
  return Math.max(READ_URL_SECONDS, Math.ceil(2 * durationSeconds));
}
