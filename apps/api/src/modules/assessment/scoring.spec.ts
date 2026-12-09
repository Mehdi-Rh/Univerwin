import { describe, expect, it } from 'vitest';
import {
  best,
  buildSnapshot,
  score,
  toLearnerResult,
  type Answer,
  type QuizToScore,
} from './scoring.js';

type Question = QuizToScore['questions'][number];

const question = (id: string, correct: string[], wrong: string[] = []): Question => ({
  id,
  prompt: `Prompt ${id}`,
  options: [
    ...correct.map((o) => ({ id: o, label: `Label ${o}`, isCorrect: true })),
    ...wrong.map((o) => ({ id: o, label: `Label ${o}`, isCorrect: false })),
  ],
});

const quiz = (questions: Question[], passScore = 70): QuizToScore => ({
  title: 'Quiz',
  passScore,
  required: true,
  questions,
});

const multi = quiz([question('q1', ['a', 'b'], ['c'])]);
const correctFor = (answers: Answer[]) => buildSnapshot(multi, answers).questions[0]?.correct;

describe('scoring @critical', () => {
  it('multi-answer: a partial selection is wrong', () => {
    expect(correctFor([{ questionId: 'q1', optionIds: ['a'] }])).toBe(false);
  });

  it('multi-answer: the exact set is right, in any order', () => {
    expect(correctFor([{ questionId: 'q1', optionIds: ['b', 'a'] }])).toBe(true);
  });

  it('multi-answer: an extra option is wrong', () => {
    expect(correctFor([{ questionId: 'q1', optionIds: ['a', 'b', 'c'] }])).toBe(false);
  });

  it('a question with no answer is wrong', () => {
    expect(correctFor([])).toBe(false);
  });

  const twoOfThree = (passScore: number) =>
    score(
      buildSnapshot(
        quiz(
          [
            question('q1', ['a'], ['b']),
            question('q2', ['c'], ['d']),
            question('q3', ['e'], ['f']),
          ],
          passScore,
        ),
        [
          { questionId: 'q1', optionIds: ['a'] },
          { questionId: 'q2', optionIds: ['c'] },
          { questionId: 'q3', optionIds: ['f'] },
        ],
      ),
    );

  it('2 of 3 right with pass 70 → 67, not passed', () => {
    expect(twoOfThree(70)).toEqual({ score: 67, passed: false });
  });

  it('2 of 3 right with pass 60 → 67, passed', () => {
    expect(twoOfThree(60)).toEqual({ score: 67, passed: true });
  });

  it('a score equal to the pass score passes', () => {
    const snapshot = buildSnapshot(quiz([question('q1', ['a'], ['b'])], 100), [
      { questionId: 'q1', optionIds: ['a'] },
    ]);
    expect(score(snapshot)).toEqual({ score: 100, passed: true });
  });
});

describe('attempt snapshot @critical', () => {
  const live = quiz([question('q1', ['a', 'b'], ['c']), question('q2', ['d'], ['e'])]);
  const snapshot = buildSnapshot(live, [
    { questionId: 'q1', optionIds: ['a', 'b'] },
    { questionId: 'q2', optionIds: ['e'] },
  ]);

  it('holds the quiz, each prompt, options with isCorrect, the selected ids and correct per question', () => {
    expect(snapshot).toEqual({
      quizTitle: 'Quiz',
      passScore: 70,
      required: true,
      questions: [
        {
          questionId: 'q1',
          prompt: 'Prompt q1',
          options: [
            { optionId: 'a', label: 'Label a', isCorrect: true },
            { optionId: 'b', label: 'Label b', isCorrect: true },
            { optionId: 'c', label: 'Label c', isCorrect: false },
          ],
          selectedOptionIds: ['a', 'b'],
          correct: true,
        },
        {
          questionId: 'q2',
          prompt: 'Prompt q2',
          options: [
            { optionId: 'd', label: 'Label d', isCorrect: true },
            { optionId: 'e', label: 'Label e', isCorrect: false },
          ],
          selectedOptionIds: ['e'],
          correct: false,
        },
      ],
    });
  });

  it('is a copy: editing the live quiz afterwards does not change it (R-DB-08)', () => {
    const before = JSON.stringify(snapshot);
    const option = live.questions[0]?.options[0];
    if (option) (option as { label: string }).label = 'Edited';
    expect(JSON.stringify(snapshot)).toBe(before);
  });

  it('learner result has right/wrong per question only, no isCorrect and no options', () => {
    const result = toLearnerResult(snapshot);
    expect(result).toEqual([
      { questionId: 'q1', correct: true },
      { questionId: 'q2', correct: false },
    ]);
    expect(JSON.stringify(result)).not.toMatch(/isCorrect|options|optionId/);
  });
});

describe('best score @critical', () => {
  it('picks the highest score', () => {
    expect(
      best([
        { score: 40, passed: false },
        { score: 90, passed: true },
        { score: 60, passed: false },
      ]).bestScore,
    ).toBe(90);
  });

  it('is passed when any attempt passed, even if a later one failed', () => {
    expect(
      best([
        { score: 80, passed: true },
        { score: 20, passed: false },
      ]).passed,
    ).toBe(true);
  });

  it('keeps an old pass even if the best score is now under a raised pass score (A-11)', () => {
    expect(
      best([
        { score: 70, passed: true },
        { score: 75, passed: false },
      ]),
    ).toEqual({ bestScore: 75, passed: true });
  });

  it('is not passed when no attempt passed', () => {
    expect(best([{ score: 50, passed: false }]).passed).toBe(false);
  });

  it('has no best score before any attempt', () => {
    expect(best([])).toEqual({ bestScore: null, passed: false });
  });
});
