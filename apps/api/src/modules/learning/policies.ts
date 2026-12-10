import type { ErrorCode } from '../../shared/errors/app-error.js';
import { READ_URL_SECONDS } from '../../shared/storage/storage.js';

// R-AU-04: the learner data rules (published, enrolled, D-04), pure so they are tested alone.
// File: the rules that say what a learner may see and do (see a course, enrol, watch a video).
// Every function here is "pure": it does not read the database and does not save anything.
// The caller loads the data and gives it as arguments. So each rule is easy to test alone (policies.spec.ts).

/** The 2 course statuses a learner can see. A `draft` course is never shown to a learner. */
export type LearnerStatus = 'published' | 'archived';

/** The only course fields the rules need: its status and its delete date (null = not deleted). */
export interface CourseState {
  status: string;
  deletedAt: Date | null;
}

/** Statuses a learner can ever see: the catalogue lists `published`, enrolled learners also keep `archived`. */
export const CATALOGUE_STATUS = 'published';
export const ENROLLED_STATUSES: readonly LearnerStatus[] = ['published', 'archived'];

/**
 * Says if the learner is enrolled: true when an enrolment row exists.
 * Does not check the course status: use `isVisible` for that.
 */
export function isEnrolled(enrollment: { id: string } | null | undefined): boolean {
  return enrollment != null;
}

// D-04: drafts and deleted courses never show; an archived course only to learners already enrolled.
/**
 * Says if a learner can see this course.
 * - Deleted course: never visible.
 * - Published course: visible to every learner, enrolled or not.
 * - Archived course: visible only to learners who were already enrolled.
 * - Draft course: never visible.
 * Does not check other rules, like "can this learner enrol?". Use `enrollmentRefusal` for that.
 */
export function isVisible<C extends CourseState>(
  course: C,
  enrollment: { id: string } | null | undefined,
): course is C & { status: LearnerStatus } {
  if (course.deletedAt !== null) return false;
  if (course.status === CATALOGUE_STATUS) return true;
  return course.status === 'archived' && isEnrolled(enrollment);
}

// 06b: missing, deleted or draft → 404 (never reveal a draft); archived → 409 (D-04, no new enrolment).
/**
 * Says if a learner can enrol in this course, and if not, why.
 * Returns null when enrolment is allowed (only a published course).
 * Returns 'course_not_found' (error 404) for a missing, deleted or draft course.
 *   A draft also gives "not found", so a learner never learns that a draft exists.
 * Returns 'course_not_published' (error 409) for an archived course: no new learners.
 * Does not save the enrolment: the service does that.
 */
export function enrollmentRefusal(
  course: CourseState | undefined,
): Extract<ErrorCode, 'course_not_found' | 'course_not_published'> | null {
  if (!course || course.deletedAt !== null || course.status === 'draft') return 'course_not_found';
  return course.status === CATALOGUE_STATUS ? null : 'course_not_published';
}

// 06b: a video whose course the learner can't see answers 404 (never reveal a draft); visible but not enrolled → 403.
/**
 * Says if a learner can watch a video of this course, and if not, why.
 * Returns null when the learner can watch it.
 * Returns 'video_not_found' (error 404) when the learner cannot see the course.
 * Returns 'not_enrolled' (error 403) when the learner can see the course but is not enrolled.
 * Does not check the video itself (deleted, not ready): the caller does that.
 */
export function videoRefusal(
  course: CourseState | undefined,
  enrollment: { id: string } | null | undefined,
): Extract<ErrorCode, 'video_not_found' | 'not_enrolled'> | null {
  if (!course || !isVisible(course, enrollment)) return 'video_not_found';
  return isEnrolled(enrollment) ? null : 'not_enrolled';
}

// R-ED-05: short-lived, but long enough to watch the whole video at normal speed with pauses.
/**
 * Says how many seconds a video play link stays valid.
 * It is 2 × the video length, and never less than the normal link time (READ_URL_SECONDS = 15 minutes).
 * Example: a 10-minute video gets a link valid for 20 minutes. A 3-minute video gets 15 minutes.
 * Does not make the link: the storage code does that.
 */
export function playbackUrlSeconds(durationSeconds: number): number {
  return Math.max(READ_URL_SECONDS, Math.ceil(2 * durationSeconds));
}
