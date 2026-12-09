import { describe, expect, it } from 'vitest';
import { enrollmentRefusal, isEnrolled, isVisible } from './policies.js';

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
});
