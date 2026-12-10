import { describe, expect, it } from 'vitest';
import {
  enrollmentRefusal,
  isEnrolled,
  isVisible,
  playbackUrlSeconds,
  videoRefusal,
} from './policies.js';

// Tests policies.ts: who can see a course, enrol, and watch a video.
// Unit test: it tests pure functions only. No database, no Docker. Fast.
// No test here is tagged "@critical", so CI does not run this file on every push (only pnpm test does).

// A fake enrolment row, and a helper to make a course with a status (and a delete date).
const enrollment = { id: '0193f000-0000-7000-8000-000000000001' };
const course = (status: string, deletedAt: Date | null = null) => ({ status, deletedAt });

describe('learning policies', () => {
  it('isEnrolled is true only with an enrolment row', () => {
    expect(isEnrolled(enrollment)).toBe(true);
    expect(isEnrolled(undefined)).toBe(false);
    expect(isEnrolled(null)).toBe(false);
  });

  it.each([
    ['published', null, undefined, true],
    ['published', null, enrollment, true],
    ['archived', null, enrollment, true],
    ['archived', null, undefined, false],
    ['draft', null, undefined, false],
    ['draft', null, enrollment, false],
    ['published', new Date(), enrollment, false],
    ['archived', new Date(), enrollment, false],
  ])('isVisible: %s course (deleted %s), enrolment %o → %s', (status, deletedAt, e, visible) => {
    expect(isVisible(course(status, deletedAt), e)).toBe(visible);
  });

  it.each([
    [undefined, 'course_not_found'],
    [course('draft'), 'course_not_found'],
    [course('published', new Date()), 'course_not_found'],
    [course('archived'), 'course_not_published'],
    [course('published'), null],
  ])('enrollmentRefusal(%o) → %s', (c, refusal) => {
    expect(enrollmentRefusal(c)).toBe(refusal);
  });

  it.each([
    [undefined, enrollment, 'video_not_found'],
    [course('draft'), enrollment, 'video_not_found'],
    [course('published', new Date()), enrollment, 'video_not_found'],
    [course('archived'), undefined, 'video_not_found'],
    [course('published'), undefined, 'not_enrolled'],
    [course('published'), enrollment, null],
    [course('archived'), enrollment, null],
  ])('videoRefusal(%o, enrolment %o) → %s', (c, e, refusal) => {
    expect(videoRefusal(c, e)).toBe(refusal);
  });

  it.each([
    [60, 900],
    [450, 900],
    [451, 902],
    [1200.5, 2401],
  ])('playbackUrlSeconds(%s) → %s (max of 15 min and 2 × duration)', (duration, seconds) => {
    expect(playbackUrlSeconds(duration)).toBe(seconds);
  });
});
