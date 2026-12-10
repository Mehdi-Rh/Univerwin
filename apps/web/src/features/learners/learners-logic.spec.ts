import type { AdminCourse, AdminLearnerAttempt } from '@univerwin/contracts/types';
import { describe, expect, it } from 'vitest';
import {
  answerText,
  countText,
  groupAttempts,
  groupSubtitle,
  initialsOf,
  isEligible,
  learnersQuery,
  quizzesText,
  relativeDay,
  scoreText,
  takenText,
  videoLabel,
  videoState,
} from './learners-logic';

const attempt = (id: string, quizId: string, score: number, at: string): AdminLearnerAttempt => ({
  attemptId: id,
  quizId,
  quizTitle: `Quiz ${quizId}`,
  score,
  passed: score >= 70,
  startedAt: at,
  submittedAt: at,
  questions: [],
});

describe('learnersQuery', () => {
  it.each([
    [
      { key: 'progress', dir: 'desc' },
      { sort: 'progress', order: 'desc', limit: 20 },
    ],
    [
      { key: 'name', dir: 'asc' },
      { sort: 'name', order: 'asc', limit: 20 },
    ],
    [
      { key: 'lastActivity', dir: 'desc' },
      { sort: 'lastActivity', order: 'desc', limit: 20 },
    ],
  ] as const)('%j → %j', (sort, expected) => {
    expect(learnersQuery(sort)).toEqual(expected);
  });
});

describe('list texts', () => {
  it.each([
    [{ quizzesPassed: 2, quizzesTotal: 5 }, '2 / 5 quiz réussis'],
    [{ quizzesPassed: 0, quizzesTotal: 0 }, '–'],
  ])('quizzesText %j', (counts, text) => {
    expect(quizzesText(counts as never)).toBe(text);
  });

  it('shows a dash when there is no score', () => {
    expect(scoreText(null)).toBe('–');
    expect(scoreText(88)).toBe('88 %');
  });

  it('is eligible only at 100 %', () => {
    expect(isEligible({ progressPercent: 100 })).toBe(true);
    expect(isEligible({ progressPercent: 99 })).toBe(false);
  });

  it.each([
    [3, false, '3 apprenants'],
    [1, false, '1 apprenant'],
    [20, true, '20 apprenants affichés · 20 par page'],
  ])('countText %i %s', (shown, more, text) => {
    expect(countText(shown, more)).toBe(text);
  });
});

describe('relativeDay', () => {
  const now = new Date(2026, 11, 10, 15, 0);
  it.each([
    [new Date(2026, 11, 10, 14, 2), "aujourd'hui, 14:02"],
    [new Date(2026, 11, 9, 23, 0), 'hier'],
    [new Date(2026, 11, 1, 10, 0), 'il y a 9 jours'],
  ])('%s', (date, text) => {
    expect(relativeDay(date.toISOString(), now)).toBe(text);
  });
});

describe('detail texts', () => {
  it('computes the time taken', () => {
    expect(takenText('2026-12-01T10:00:00Z', '2026-12-01T10:01:40Z')).toBe('durée 1 min 40');
    expect(takenText('2026-12-01T10:00:00Z', '2026-12-01T10:00:35Z')).toBe('durée 0 min 35');
  });

  it('takes the initials', () => {
    expect(initialsOf('Sara Amrani')).toBe('SA');
    expect(initialsOf('  lina ')).toBe('L');
  });

  it.each([
    [{ completed: true, creditedPercent: 100 }, 'Validée'],
    [{ completed: false, creditedPercent: 62 }, 'en cours'],
    [{ completed: false, creditedPercent: 0 }, 'pas commencée'],
  ])('videoState %j', (video, state) => {
    expect(videoState(video)).toBe(state);
  });

  it('answers: chosen labels, or "Sans réponse"', () => {
    const option = (label: string, selected: boolean) => ({
      optionId: label,
      label,
      isCorrect: false,
      selected,
    });
    const question = (options: ReturnType<typeof option>[]) => ({
      questionId: 'q',
      prompt: 'p',
      correct: false,
      options,
    });
    expect(answerText(question([option('1', true), option('2', false)]))).toBe('Réponse : 1');
    expect(answerText(question([option('1', true), option('2', true)]))).toBe('Réponse : 1, 2');
    expect(answerText(question([option('1', false)]))).toBe('Sans réponse');
  });
});

describe('groupAttempts', () => {
  const list = [
    attempt('a3', 'q1', 100, '2026-12-03T10:00:00Z'),
    attempt('a2', 'q2', 90, '2026-12-02T10:00:00Z'),
    attempt('a1', 'q1', 100, '2026-12-01T10:00:00Z'),
    attempt('a0', 'q1', 40, '2026-11-30T10:00:00Z'),
  ];

  it('groups by quiz in order of latest attempt, numbered from the oldest', () => {
    const groups = groupAttempts(list);
    expect(groups.map((group) => group.quizId)).toEqual(['q1', 'q2']);
    expect(groups[0]?.attempts.map((item) => [item.attemptId, item.number])).toEqual([
      ['a3', 3],
      ['a1', 2],
      ['a0', 1],
    ]);
  });

  it('highlights one best attempt: the earliest with the top score', () => {
    const [first, second] = groupAttempts(list);
    expect(first?.bestScore).toBe(100);
    expect(first?.attempts.filter((item) => item.best).map((item) => item.attemptId)).toEqual([
      'a1',
    ]);
    expect(second?.attempts[0]?.best).toBe(true);
  });

  it('has no group without attempts', () => {
    expect(groupAttempts([])).toEqual([]);
  });
});

describe('course tree helpers', () => {
  const course = {
    chapters: [
      { id: 'c1', title: 'A', videos: [], quizzes: [] },
      {
        id: 'c2',
        title: 'B',
        videos: [],
        quizzes: [{ id: 'q1', required: true, passScore: 70 }],
      },
    ],
  } as unknown as AdminCourse;
  const group = groupAttempts([attempt('a', 'q1', 80, '2026-12-01T10:00:00Z')])[0];

  it('prefixes the chapter number when the tree is known', () => {
    const video = { chapterId: 'c2', title: 'La boucle' } as never;
    expect(videoLabel(video, course)).toBe('2 · La boucle');
    expect(videoLabel(video, undefined)).toBe('La boucle');
  });

  it('adds the quiz rule to the subtitle only with the tree', () => {
    expect(group && groupSubtitle(group, course)).toBe('requis · seuil 70 % · meilleur 80 %');
    expect(group && groupSubtitle(group, undefined)).toBe('meilleur 80 %');
  });
});
