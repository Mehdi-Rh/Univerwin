import type { AdminChapter, AdminQuiz, AdminVideo } from '@univerwin/contracts/types';
import { describe, expect, it } from 'vitest';
import {
  applyStep,
  atSecondRange,
  createQuizBody,
  drawerTitle,
  endQuizTaken,
  historyNote,
  mergeIssues,
  moveQuestion,
  newQuizDraft,
  parseClock,
  placeAt,
  questionIssues,
  quizDraft,
  quizIssues,
  quizTitle,
  rangeText,
  saveReason,
  saveSteps,
  serverIssues,
  updateQuizBody,
  withQuestionId,
  type QuestionDraft,
  type QuizDraft,
  type SaveStep,
} from './quiz-form';

const video = (id: string, status = 'ready', durationSeconds: number | null = 312): AdminVideo =>
  ({
    id,
    chapterId: 'ch1',
    title: `Vidéo ${id}`,
    status,
    durationSeconds,
    sizeBytes: null,
    failureReason: null,
  }) as AdminVideo;

const savedQuiz = (over: Partial<AdminQuiz> = {}): AdminQuiz => ({
  id: 'q1',
  chapterId: 'ch1',
  title: 'Vérifier SELECT',
  placement: 'in_video',
  videoId: 'v1',
  atSecond: 160,
  passScore: 70,
  required: true,
  questions: [
    {
      id: 'a',
      prompt: 'Quelle clause choisit les colonnes ?',
      options: [
        { id: 'a1', label: 'SELECT', isCorrect: true },
        { id: 'a2', label: 'FROM', isCorrect: false },
      ],
    },
    {
      id: 'b',
      prompt: 'Que désigne FROM ?',
      options: [
        { id: 'b1', label: 'La table', isCorrect: true },
        { id: 'b2', label: 'Une colonne', isCorrect: false },
      ],
    },
  ],
  ...over,
});

const chapter = (over: Partial<AdminChapter> = {}): AdminChapter => ({
  id: 'ch1',
  title: 'Premières requêtes',
  videos: [video('v1'), video('v2', 'processing', null)],
  quizzes: [],
  ...over,
});

const question = (over: Partial<QuestionDraft> = {}): QuestionDraft => ({
  key: 'k',
  id: null,
  prompt: 'Énoncé',
  options: [
    { key: 'o1', label: 'Oui', isCorrect: true },
    { key: 'o2', label: 'Non', isCorrect: false },
  ],
  ...over,
});

const draft = (over: Partial<QuizDraft> = {}): QuizDraft => ({
  title: '',
  placement: 'in_video',
  videoId: 'v1',
  atText: '2:40',
  passScore: 70,
  required: true,
  questions: [question()],
  ...over,
});

const context = { videos: [video('v1')], endTaken: false };

describe('placing the quiz from the preview (P-06)', () => {
  it('scrub to 1:05, "Placer le quiz ici" → atSecond 65', () => {
    expect(placeAt(65.4, 312)).toBe(65);
    expect(createQuizBody(draft({ atText: '1:05' })).atSecond).toBe(65);
  });

  it.each([
    [0, 1],
    [0.6, 1],
    [312, 311],
    [400, 311],
  ])('keeps %s inside the range → %s', (seconds, expected) => {
    expect(placeAt(seconds, 312)).toBe(expected);
  });

  it('range is 0:01 to the last second before the end (board 11)', () => {
    expect(atSecondRange(312)).toEqual({ min: 1, max: 311 });
    expect(atSecondRange(312.5)).toEqual({ min: 1, max: 312 });
    expect(rangeText(312)).toBe('entre 0:01 et 5:11');
  });

  it.each([
    ['2:40', 160],
    ['0:05', 5],
    [' 65 ', 65],
    ['2:4', null],
    ['2:60', null],
    ['abc', null],
    ['', null],
  ])('parses %j as %s', (text, expected) => {
    expect(parseClock(text)).toBe(expected);
  });
});

describe('live validation', () => {
  it('a valid quiz has no issue and no reason', () => {
    const issues = quizIssues(draft(), context);
    expect(issues).toEqual({ fields: {}, questions: {} });
    expect(saveReason(issues, draft())).toBeNull();
  });

  it.each([
    ['0:00', 'Choisissez un moment entre 0:01 et 5:11.'],
    ['5:12', 'Choisissez un moment entre 0:01 et 5:11.'],
    ['', 'Choisissez un moment entre 0:01 et 5:11.'],
  ])('atSecond %j out of range', (atText, message) => {
    expect(quizIssues(draft({ atText }), context).fields.atSecond).toBe(message);
  });

  it.each([
    [question({ prompt: ' ' }), ["Écrivez l'énoncé."]],
    [
      question({ options: [{ key: 'o', label: 'La table à lire', isCorrect: false }] }),
      ['Ajoutez au moins 2 options.', 'Cochez au moins une bonne réponse.'],
    ],
    [
      question({
        options: [
          { key: 'o1', label: 'Oui', isCorrect: true },
          { key: 'o2', label: '', isCorrect: false },
        ],
      }),
      ['Écrivez le texte de chaque option.'],
    ],
  ])('question issues %#', (item, expected) => {
    expect(questionIssues(item)).toEqual(expected);
  });

  it('save reason names the only question with problems (board 11)', () => {
    const bad = question({
      key: 'bad',
      options: [{ key: 'o', label: 'La table à lire', isCorrect: false }],
    });
    const value = draft({ questions: [question(), bad] });
    expect(saveReason(quizIssues(value, context), value)).toBe(
      '2 points à corriger dans la question 2',
    );
  });

  it('save reason counts every place otherwise', () => {
    const value = draft({ atText: '', questions: [question({ prompt: '' })] });
    expect(saveReason(quizIssues(value, context), value)).toBe('2 points à corriger');
    const one = draft({ atText: '' });
    expect(saveReason(quizIssues(one, context), one)).toBe('1 point à corriger');
  });

  it('needs a question, a ready video, and a free end slot', () => {
    expect(quizIssues(draft({ questions: [] }), context).fields.questions).toBe(
      'Ajoutez au moins une question.',
    );
    expect(quizIssues(draft({ videoId: null }), context).fields.placement).toBe(
      'Aucune vidéo prête dans ce chapitre.',
    );
    expect(
      quizIssues(draft({ placement: 'chapter_end' }), { ...context, endTaken: true }).fields
        .placement,
    ).toBe('Ce chapitre a déjà un quiz de fin.');
  });
});

describe('drafts', () => {
  it('a new quiz from the chapter goes at the end; 70 %, required, one blank question (A9)', () => {
    const value = newQuizDraft(chapter(), null);
    expect(value).toMatchObject({ placement: 'chapter_end', videoId: 'v1', passScore: 70 });
    expect(value.required).toBe(true);
    expect(value.questions).toHaveLength(1);
    expect(value.questions[0]?.options).toHaveLength(2);
  });

  it('a new quiz from a video menu, or when the end slot is taken, sits in the video', () => {
    expect(newQuizDraft(chapter(), 'v1').placement).toBe('in_video');
    const taken = chapter({ quizzes: [savedQuiz({ placement: 'chapter_end', videoId: null })] });
    expect(endQuizTaken(taken, null)).toBe(true);
    expect(endQuizTaken(taken, 'q1')).toBe(false);
    expect(newQuizDraft(taken, null).placement).toBe('in_video');
  });

  it('an existing quiz becomes an editable draft keyed by ids', () => {
    const value = quizDraft(savedQuiz(), chapter());
    expect(value).toMatchObject({ title: 'Vérifier SELECT', atText: '2:40' });
    expect(value.questions.map((q) => [q.key, q.id])).toEqual([
      ['a', 'a'],
      ['b', 'b'],
    ]);
  });

  it('titles: default when empty, drawer heading per placement', () => {
    expect(quizTitle(draft())).toBe('Quiz à 2:40');
    expect(quizTitle(draft({ placement: 'chapter_end' }))).toBe('Quiz de fin de chapitre');
    expect(quizTitle(draft({ title: '  Bilan ' }))).toBe('Bilan');
    expect(drawerTitle(draft(), chapter())).toBe('Quiz · « Vidéo v1 »');
    expect(drawerTitle(draft({ placement: 'chapter_end' }), chapter())).toBe(
      'Quiz de fin · « Premières requêtes »',
    );
  });

  it('moves a question before another', () => {
    const value = draft({ questions: [question({ key: 'x' }), question({ key: 'y' })] });
    expect(moveQuestion(value, 'y', 'x').questions.map((q) => q.key)).toEqual(['y', 'x']);
  });

  it.each([
    [0, null],
    [1, "1 apprenant a déjà répondu : ses tentatives gardent la version d'origine."],
    [2, "2 apprenants ont déjà répondu : leurs tentatives gardent la version d'origine."],
  ])('history note for %s learners (A10)', (count, expected) => {
    expect(historyNote(count)).toBe(expected);
  });
});

describe('save steps', () => {
  it('a new quiz: create it, then each question in order, no reorder', () => {
    const value = draft({
      questions: [question({ key: 'x' }), question({ key: 'y', prompt: ' Deux ' })],
    });
    const steps = saveSteps(null, value);
    expect(steps.map((s) => s.kind)).toEqual(['createQuiz', 'createQuestion', 'createQuestion']);
    expect(steps[0]).toEqual({
      kind: 'createQuiz',
      body: {
        title: 'Quiz à 2:40',
        placement: 'in_video',
        videoId: 'v1',
        atSecond: 160,
        passScore: 70,
        required: true,
      },
    });
    expect(steps[2]).toMatchObject({ key: 'y', body: { prompt: 'Deux' } });
  });

  it('an end quiz sends no video or second', () => {
    expect(createQuizBody(draft({ placement: 'chapter_end' }))).toEqual({
      title: 'Quiz de fin de chapitre',
      placement: 'chapter_end',
      passScore: 70,
      required: true,
    });
  });

  it('nothing changed → no call', () => {
    expect(saveSteps(savedQuiz(), quizDraft(savedQuiz(), chapter()))).toEqual([]);
  });

  it('edits send only what changed; a moved quiz sends its whole placement', () => {
    const quiz = savedQuiz();
    expect(updateQuizBody(quiz, { ...quizDraft(quiz, chapter()), passScore: 80 })).toEqual({
      passScore: 80,
    });
    expect(updateQuizBody(quiz, { ...quizDraft(quiz, chapter()), atText: '1:05' })).toEqual({
      placement: 'in_video',
      videoId: 'v1',
      atSecond: 65,
    });
    expect(
      updateQuizBody(quiz, { ...quizDraft(quiz, chapter()), placement: 'chapter_end' }),
    ).toEqual({ placement: 'chapter_end' });
  });

  it('delete, update, create, then reorder when the order differs from the server one', () => {
    const quiz = savedQuiz();
    const value = quizDraft(quiz, chapter());
    const [a, b] = value.questions;
    if (!a || !b) throw new Error('fixture');
    const edited = {
      ...value,
      questions: [question({ key: 'new' }), { ...b, prompt: 'Que désigne FROM ? (v2)' }],
    };
    const steps = saveSteps(quiz, edited);
    expect(steps).toEqual([
      { kind: 'deleteQuestion', questionId: 'a' },
      expect.objectContaining({ kind: 'createQuestion', key: 'new' }),
      {
        kind: 'updateQuestion',
        key: 'b',
        questionId: 'b',
        body: {
          prompt: 'Que désigne FROM ? (v2)',
          options: [
            { label: 'La table', isCorrect: true },
            { label: 'Une colonne', isCorrect: false },
          ],
        },
      },
      { kind: 'reorder', keys: ['new', 'b'] },
    ]);
    // A new question appended at the end needs no reorder.
    expect(
      saveSteps(quiz, { ...value, questions: [a, b, question({ key: 'z' })] }).map((s) => s.kind),
    ).toEqual(['createQuestion']);
    // Swapping two saved questions is one reorder.
    expect(saveSteps(quiz, { ...value, questions: [b, a] })).toEqual([
      { kind: 'reorder', keys: ['b', 'a'] },
    ]);
  });

  it('after a partial failure, the steps left skip what was saved', () => {
    const value = draft({ questions: [question({ key: 'x' }), question({ key: 'y' })] });
    const created = savedQuiz({ title: 'Quiz à 2:40', questions: [] });
    let saved = applyStep(null, { kind: 'createQuiz', body: createQuizBody(value) }, created);
    const step = saveSteps(saved, value)[0];
    if (step?.kind !== 'createQuestion') throw new Error('expected a question');
    const result = { id: 'srv-x', prompt: 'Énoncé', options: [] };
    saved = applyStep(saved, step, {
      ...result,
      options: [
        { id: 'p1', label: 'Oui', isCorrect: true },
        { id: 'p2', label: 'Non', isCorrect: false },
      ],
    });
    const next = withQuestionId(value, 'x', 'srv-x');
    expect(saveSteps(saved, next).map((s) => s.kind)).toEqual(['createQuestion']);
  });
});

describe('server errors', () => {
  const createStep = { kind: 'createQuiz', body: createQuizBody(draft()) } as const;

  it('at_second_out_of_range lands on the moment field', () => {
    const error = { status: 422, code: 'at_second_out_of_range' };
    expect(serverIssues(error, createStep)).toEqual({
      fields: { atSecond: 'Choisissez un moment compris dans la durée de la vidéo.' },
      questions: {},
    });
  });

  it.each([
    ['body.atSecond', 'atSecond'],
    ['body.videoId', 'atSecond'],
    ['body.title', 'title'],
  ])('validation_failed on %s → %s', (path, field) => {
    const error = { status: 422, code: 'validation_failed', errors: [{ path, message: 'Non' }] };
    expect(serverIssues(error, createStep)?.fields).toEqual({ [field]: 'Non' });
  });

  it('a refused question shows on its card; other codes are toasts', () => {
    const error = {
      status: 422,
      code: 'validation_failed',
      errors: [{ path: 'body.options', message: 'Au moins une bonne réponse.' }],
    };
    const step: SaveStep = { kind: 'createQuestion', key: 'k', body: { prompt: 'x', options: [] } };
    expect(serverIssues(error, step)).toEqual({
      fields: {},
      questions: { k: ['Au moins une bonne réponse.'] },
    });
    expect(serverIssues({ status: 409, code: 'video_not_ready' }, createStep)).toBeNull();
    expect(serverIssues({ status: 409, code: 'limit_reached' }, step)).toBeNull();
  });

  it('server issues add to the live ones', () => {
    const live = { fields: { title: 'a' }, questions: { k: ['x'] } };
    expect(mergeIssues(live, { fields: { atSecond: 'b' }, questions: { k: ['y'] } })).toEqual({
      fields: { title: 'a', atSecond: 'b' },
      questions: { k: ['x', 'y'] },
    });
    expect(mergeIssues(live, null)).toBe(live);
  });
});
