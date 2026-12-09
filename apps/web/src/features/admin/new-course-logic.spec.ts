import { describe, expect, it } from 'vitest';
import { canCreate, newCourseBody, titleError } from './new-course-logic';

describe('new course logic', () => {
  it.each([
    ['Introduction à SQL', true],
    ['   ', false],
    ['', false],
  ])('canCreate(%j) is %s', (title, ok) => {
    expect(canCreate(title)).toBe(ok);
  });

  it('sends the trimmed title, with the title as the first description', () => {
    expect(newCourseBody('  Introduction à SQL ')).toEqual({
      title: 'Introduction à SQL',
      description: 'Introduction à SQL',
    });
  });

  it('reads the server message for the title field only', () => {
    expect(titleError({ errors: [{ path: 'body.title', message: 'Trop long' }] })).toBe(
      'Trop long',
    );
    expect(titleError({ errors: [{ path: 'body.description', message: 'x' }] })).toBeUndefined();
    expect(titleError(new TypeError('network'))).toBeUndefined();
  });
});
