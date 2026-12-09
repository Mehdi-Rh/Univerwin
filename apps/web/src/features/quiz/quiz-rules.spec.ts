import type { LearnerAttemptResult, LearnerQuiz } from '@univerwin/contracts/types';
import { describe, expect, it } from 'vitest';
import {
  afterChapter,
  findQuiz,
  markSubmitted,
  questionResults,
  quizEyebrow,
  resultHeadline,
  submitBlocker,
  submitIntent,
  toAnswers,
  toggleOption,
} from './quiz-rules';

const question = (id: string, options: string[]) => ({
  id,
  prompt: `Question ${id}`,
  options: options.map((option) => ({ id: option, label: option })),
});

const quiz = (extra: Partial<LearnerQuiz> = {}): LearnerQuiz => ({
  id: 'q',
  title: 'Les boucles',
  placement: 'in_video',
  videoId: 'v',
  atSecond: 250,
  required: true,
  passScore: 70,
  bestScore: null,
  passed: false,
  questions: [question('a', ['a1', 'a2', 'a3']), question('b', ['b1', 'b2'])],
  ...extra,
});

const result = (score: number, passed: boolean): LearnerAttemptResult => ({
  attemptId: 't',
  score,
  passed,
  bestScore: score,
  questions: [
    { questionId: 'b', correct: false },
    { questionId: 'a', correct: true },
  ],
});

describe('toggleOption', () => {
  it('ticks then unticks an option, leaving other questions alone', () => {
    const ticked = toggleOption({ b: ['b1'] }, 'a', 'a2');
    expect(ticked).toEqual({ b: ['b1'], a: ['a2'] });
    expect(toggleOption(ticked, 'a', 'a2')).toEqual({ b: ['b1'], a: [] });
  });
});

describe('submitBlocker (L13)', () => {
  it.each([
    [
      'nothing answered, one question',
      [question('a', ['a1'])],
      {},
      'Choisissez au moins une réponse',
    ],
    [
      'one of two answered',
      quiz().questions,
      { a: ['a1'] },
      'Répondez à chaque question pour valider',
    ],
    [
      'an answer unticked again',
      quiz().questions,
      { a: ['a1'], b: [] },
      'Répondez à chaque question pour valider',
    ],
    ['every question answered', quiz().questions, { a: ['a1', 'a3'], b: ['b2'] }, null],
  ])('%s', (_name, questions, answers, expected) => {
    expect(submitBlocker(questions, answers)).toBe(expected);
  });
});

describe('toAnswers', () => {
  it('follows the quiz order of questions and options, whatever the click order', () => {
    expect(toAnswers(quiz().questions, { b: ['b2'], a: ['a3', 'a1'] })).toEqual([
      { questionId: 'a', optionIds: ['a1', 'a3'] },
      { questionId: 'b', optionIds: ['b2'] },
    ]);
  });
});

describe('submitIntent (Idempotency-Key)', () => {
  const answers = [{ questionId: 'a', optionIds: ['a1'] }];
  let count = 0;
  const newKey = () => `key-${++count}`;

  it('keeps the key when the same answers are sent again (retry of the same click)', () => {
    const first = submitIntent(null, answers, newKey);
    expect(submitIntent(first, [{ questionId: 'a', optionIds: ['a1'] }], newKey)).toBe(first);
  });

  it('makes a new key for other answers (a new attempt)', () => {
    const first = submitIntent(null, answers, newKey);
    const other = submitIntent(first, [{ questionId: 'a', optionIds: ['a2'] }], newKey);
    expect(other.key).not.toBe(first.key);
  });
});

describe('quizEyebrow', () => {
  it.each([
    [quiz(), 'Quiz · 4:10 · requis'],
    [quiz({ required: false }), 'Quiz · 4:10 · facultatif'],
    [
      quiz({ placement: 'chapter_end', atSecond: null, videoId: null }),
      'Quiz de fin de chapitre · requis · seuil 70 %',
    ],
  ])('%#', (item, expected) => {
    expect(quizEyebrow(item)).toBe(expected);
  });
});

describe('resultHeadline', () => {
  const end = { placement: 'chapter_end' as const, atSecond: null, videoId: null };
  it.each([
    [
      'in-video passed',
      quiz(),
      result(100, true),
      true,
      'Réussi · 100 %',
      "La vidéo reprend où vous l'avez laissée.",
    ],
    [
      'in-video failed, required (L14)',
      quiz(),
      result(0, false),
      false,
      'Pas encore réussi · 0 %',
      'Vous pouvez continuer la vidéo ; ce quiz est requis pour le certificat, réessayez quand vous voulez.',
    ],
    [
      'in-video failed, optional',
      quiz({ required: false }),
      result(50, false),
      false,
      'Pas encore réussi · 50 %',
      'Vous pouvez continuer la vidéo ; réessayez quand vous voulez.',
    ],
    [
      'chapter end passed',
      quiz(end),
      result(80, true),
      true,
      'Réussi · 80 %',
      'Chapitre terminé. Meilleur score enregistré.',
    ],
    [
      'chapter end failed',
      quiz(end),
      result(50, false),
      false,
      'Pas encore réussi · 50 % (70 % requis)',
      'Ce quiz est requis pour le certificat. Revoyez le chapitre si besoin, puis réessayez.',
    ],
  ])('%s', (_name, item, outcome, passed, title, detail) => {
    expect(resultHeadline(item, outcome)).toEqual({ passed, title, detail });
  });
});

describe('questionResults', () => {
  it('lists right/wrong in quiz order, numbered, with no option data', () => {
    expect(questionResults(quiz(), result(50, false))).toEqual([
      { id: 'a', text: '1. Question a', correct: true },
      { id: 'b', text: '2. Question b', correct: false },
    ]);
  });
});

describe('markSubmitted', () => {
  it('marks only the given quiz as submitted', () => {
    const markers = [
      { quizId: 'q1', atSecond: 10, submitted: false },
      { quizId: 'q2', atSecond: 20, submitted: false },
    ];
    expect(markSubmitted(markers, 'q2')).toEqual([
      { quizId: 'q1', atSecond: 10, submitted: false },
      { quizId: 'q2', atSecond: 20, submitted: true },
    ]);
  });
});

describe('findQuiz and afterChapter', () => {
  const outlineQuiz = (id: string) => ({
    id,
    title: 'Quiz',
    placement: 'chapter_end' as const,
    videoId: null,
    atSecond: null,
    required: true,
    passScore: 70,
    bestScore: null,
    passed: false,
    locked: false,
  });
  const outlineVideo = (id: string) => ({
    id,
    title: id,
    durationSeconds: 60,
    lastPosition: 0,
    creditedSeconds: 0,
    completed: false,
  });
  const chapters = [
    { id: 'c1', title: 'Bases', videos: [outlineVideo('v1')], quizzes: [] },
    { id: 'c2', title: 'Boucles', videos: [outlineVideo('v2')], quizzes: [outlineQuiz('q2')] },
    { id: 'c3', title: 'Vide', videos: [], quizzes: [] },
    { id: 'c4', title: 'Fonctions', videos: [outlineVideo('v4')], quizzes: [outlineQuiz('q4')] },
  ];

  it('finds the quiz with its chapter and number, or null', () => {
    expect(findQuiz(chapters, 'q2')).toMatchObject({ chapterNumber: 2, chapter: { id: 'c2' } });
    expect(findQuiz(chapters, 'nope')).toBeNull();
  });

  it.each([
    ['c2', { label: 'Chapitre suivant', to: '/courses/k/videos/v4' }],
    ['c4', { label: 'Voir la formation', to: '/courses/k' }],
  ])('after chapter %s', (chapterId, expected) => {
    expect(afterChapter('k', chapters, chapterId)).toEqual(expected);
  });
});
