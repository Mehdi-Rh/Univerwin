import { describe, expect, it } from 'vitest';
import { answersMatch, clampStartedAt, isQuizLocked, quizRefusal } from './policies.js';

const live = { deletedAt: null };

describe('quizRefusal', () => {
  it.each([
    ['missing course', undefined, null, 'quiz_not_found'],
    ['draft course', { status: 'draft', ...live }, { id: 'e' }, 'quiz_not_found'],
    [
      'deleted course',
      { status: 'published', deletedAt: new Date() },
      { id: 'e' },
      'quiz_not_found',
    ],
    ['archived, not enrolled', { status: 'archived', ...live }, null, 'quiz_not_found'],
    ['published, not enrolled', { status: 'published', ...live }, null, 'not_enrolled'],
    ['published, enrolled', { status: 'published', ...live }, { id: 'e' }, null],
    ['archived, enrolled', { status: 'archived', ...live }, { id: 'e' }, null],
  ] as const)('%s → %s', (_, course, enrollment, expected) => {
    expect(quizRefusal(course, enrollment)).toBe(expected);
  });
});

describe('isQuizLocked', () => {
  it.each([
    ['chapter_end', [true, false], true],
    ['chapter_end', [true, true], false],
    ['chapter_end', [], false],
    ['in_video', [false], false],
  ] as const)('%s with videos completed %j → %s', (placement, completed, expected) => {
    expect(isQuizLocked(placement, completed)).toBe(expected);
  });
});

describe('answersMatch @critical', () => {
  const questions = [
    { id: 'q1', options: [{ id: 'a' }, { id: 'b' }] },
    { id: 'q2', options: [{ id: 'c' }, { id: 'd' }] },
  ];

  it('accepts one answer per question with its own options', () => {
    expect(
      answersMatch(questions, [
        { questionId: 'q2', optionIds: ['c', 'd'] },
        { questionId: 'q1', optionIds: ['a'] },
      ]),
    ).toBe(true);
  });

  it.each([
    ['a missing question', [{ questionId: 'q1', optionIds: ['a'] }]],
    [
      'a question twice',
      [
        { questionId: 'q1', optionIds: ['a'] },
        { questionId: 'q1', optionIds: ['b'] },
      ],
    ],
    [
      'an unknown question',
      [
        { questionId: 'q1', optionIds: ['a'] },
        { questionId: 'q9', optionIds: ['c'] },
      ],
    ],
    [
      'an option of another question',
      [
        { questionId: 'q1', optionIds: ['c'] },
        { questionId: 'q2', optionIds: ['d'] },
      ],
    ],
    [
      'an option of another quiz',
      [
        { questionId: 'q1', optionIds: ['a', 'x'] },
        { questionId: 'q2', optionIds: ['d'] },
      ],
    ],
  ])('refuses %s', (_, answers) => {
    expect(answersMatch(questions, answers)).toBe(false);
  });

  it('refuses any answer to a quiz with no question', () => {
    expect(answersMatch([], [{ questionId: 'q1', optionIds: ['a'] }])).toBe(false);
  });
});

describe('clampStartedAt', () => {
  const submittedAt = new Date('2026-12-09T12:00:00.000Z');

  it.each([
    ['kept when inside the window', '2026-12-09T11:50:00.000Z', '2026-12-09T11:50:00.000Z'],
    ['raised to 24 h before submit', '2026-12-01T00:00:00.000Z', '2026-12-08T12:00:00.000Z'],
    ['lowered to the submit time', '2026-12-10T00:00:00.000Z', '2026-12-09T12:00:00.000Z'],
  ])('%s', (_, startedAt, expected) => {
    expect(clampStartedAt(new Date(startedAt), submittedAt).toISOString()).toBe(expected);
  });
});
