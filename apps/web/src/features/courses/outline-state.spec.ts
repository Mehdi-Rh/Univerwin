import type {
  LearnerOutlineChapter,
  LearnerOutlineQuiz,
  LearnerOutlineVideo,
} from '@univerwin/contracts/types';
import { describe, expect, it } from 'vitest';
import {
  chapterItems,
  chapterSummary,
  firstVideoId,
  heroState,
  lockReason,
  outlineStats,
  quizBadge,
  quizLabel,
  quizNote,
  quizState,
  seenPercent,
  statsText,
  videoState,
} from './outline-state';

const video = (id: string, extra: Partial<LearnerOutlineVideo> = {}): LearnerOutlineVideo => ({
  id,
  title: `Vidéo ${id}`,
  durationSeconds: 400,
  lastPosition: 0,
  creditedSeconds: 0,
  completed: false,
  ...extra,
});
const quiz = (id: string, extra: Partial<LearnerOutlineQuiz> = {}): LearnerOutlineQuiz => ({
  id,
  title: `Quiz ${id}`,
  placement: 'chapter_end',
  videoId: null,
  atSecond: null,
  required: true,
  passScore: 70,
  bestScore: null,
  passed: false,
  locked: false,
  ...extra,
});
const chapter = (
  videos: LearnerOutlineVideo[],
  quizzes: LearnerOutlineQuiz[] = [],
): LearnerOutlineChapter => ({ id: 'c', title: 'Chapitre', videos, quizzes });

describe('outlineStats / statsText', () => {
  it('counts chapters, videos, quizzes (required) and time', () => {
    const stats = outlineStats([
      chapter([video('a'), video('b')], [quiz('q1'), quiz('q2', { required: false })]),
      chapter([video('c')]),
    ]);
    expect(stats).toEqual({
      chapters: 2,
      videos: 3,
      quizzes: 2,
      requiredQuizzes: 1,
      durationSeconds: 1200,
    });
    expect(statsText(stats)).toBe('2 chapitres · 3 vidéos · 2 quiz (1 requis) · 20 min');
  });

  it('leaves quizzes out when there are none', () => {
    expect(statsText(outlineStats([chapter([video('a')])]))).toBe('1 chapitre · 1 vidéo · 7 min');
  });
});

describe('heroState', () => {
  it.each([
    [{ enrolled: false, completed: false }, 'new'],
    [{ enrolled: true, completed: false }, 'inProgress'],
    [{ enrolled: true, completed: true }, 'completed'],
  ] as const)('%j → %s', (course, state) => {
    expect(heroState(course)).toBe(state);
  });
});

it('firstVideoId skips chapters without video and handles an empty course', () => {
  expect(firstVideoId([chapter([]), chapter([video('x'), video('y')])])).toBe('x');
  expect(firstVideoId([])).toBeNull();
});

describe('videoState and seenPercent', () => {
  it.each([
    [video('a', { completed: true }), 'a', 'done'],
    [video('a', { creditedSeconds: 10 }), 'a', 'current'],
    [video('a', { creditedSeconds: 10 }), 'b', 'started'],
    [video('a'), 'b', 'new'],
  ] as const)('%j (current %s) → %s', (item, current, state) => {
    expect(videoState(item, current)).toBe(state);
  });

  it.each([
    [0, 400, 0],
    [250, 400, 62],
    [400, 400, 100],
    [500, 400, 100],
    [5, 0, 0],
  ])('%i of %i s → %i %%', (creditedSeconds, durationSeconds, percent) => {
    expect(seenPercent(video('a', { creditedSeconds, durationSeconds }))).toBe(percent);
  });
});

describe('quizzes', () => {
  it.each([
    [quiz('q', { passed: true, bestScore: 100 }), 'passed'],
    [quiz('q', { locked: true }), 'locked'],
    [quiz('q', { bestScore: 40 }), 'retry'],
    [quiz('q'), 'todo'],
  ] as const)('state of %j is %s', (item, state) => {
    expect(quizState(item)).toBe(state);
  });

  it('labels, badges and notes follow the board', () => {
    const inVideo = quiz('q', {
      placement: 'in_video',
      videoId: 'a',
      atSecond: 200,
      required: false,
    });
    expect(quizLabel(inVideo)).toBe('Quiz dans la vidéo · à 3:20');
    expect(quizLabel(quiz('e'))).toBe('Quiz de fin de chapitre');
    expect(quizBadge(quiz('e', { bestScore: 100, passed: true }))).toBe('100 % · requis');
    expect(quizBadge({ ...inVideo, bestScore: 100, passed: true })).toBe('facultatif · 100 %');
    expect(quizBadge(quiz('e'))).toBe('requis');
    expect(quizBadge(inVideo)).toBe('facultatif');
    const parent = chapter([video('a')]);
    expect(quizNote(quiz('e', { passed: true, bestScore: 100 }), null, parent)).toBe(
      'Réussi · meilleur score 100 %',
    );
    expect(quizNote(inVideo, video('a'), parent)).toBe('Pendant « Vidéo a »');
    expect(quizNote({ ...inVideo, required: true }, video('a'), parent)).toBe('Pas encore répondu');
    expect(quizNote(quiz('e', { bestScore: 40 }), null, parent)).toBe(
      'Meilleur score 40 % · 70 % pour réussir',
    );
  });

  it('L4: the lock reason names the first unfinished video', () => {
    const parent = chapter([video('a', { completed: true }), video('b')]);
    expect(lockReason(parent)).toBe('Terminez « Vidéo b » pour débloquer ce quiz.');
    expect(quizNote(quiz('e', { locked: true }), null, parent)).toBe(lockReason(parent));
  });
});

it('chapterItems puts in-video quizzes after their video by second, end quiz last', () => {
  const items = chapterItems(
    chapter(
      [video('a'), video('b')],
      [
        quiz('end'),
        quiz('late', { placement: 'in_video', videoId: 'a', atSecond: 300 }),
        quiz('early', { placement: 'in_video', videoId: 'a', atSecond: 100 }),
      ],
    ),
  ).map((item) => (item.kind === 'video' ? item.video.id : item.quiz.id));
  expect(items).toEqual(['a', 'early', 'late', 'b', 'end']);
});

describe('chapterSummary', () => {
  it.each([
    [chapter([video('a', { completed: true }), video('b')]), '1 / 2 vidéos'],
    [chapter([video('a', { completed: true })], [quiz('q')]), '1 / 1 vidéo'],
    [
      chapter([video('a', { completed: true })], [quiz('q', { passed: true })]),
      '1 / 1 vidéo · terminé',
    ],
    [
      chapter([video('a', { completed: true })], [quiz('q', { required: false })]),
      '1 / 1 vidéo · terminé',
    ],
  ])('%#', (item, text) => {
    expect(chapterSummary(item)).toBe(text);
  });
});
