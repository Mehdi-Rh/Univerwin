import type {
  LearnerOutlineChapter,
  LearnerOutlineQuiz,
  LearnerOutlineVideo,
} from '@univerwin/contracts/types';
import { describe, expect, it } from 'vitest';
import {
  currentVideoNote,
  findLesson,
  lessonQuizTitle,
  nextItem,
  requestedSecond,
} from './lesson-state';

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
  title: 'Quiz',
  placement: 'chapter_end',
  videoId: null,
  atSecond: null,
  required: true,
  passScore: 70,
  bestScore: null,
  passed: false,
  locked: true,
  ...extra,
});

const chapters: LearnerOutlineChapter[] = [
  {
    id: 'c1',
    title: 'Introduction',
    videos: [video('v1'), video('v2')],
    quizzes: [quiz('q1', { placement: 'in_video', videoId: 'v1', atSecond: 250 })],
  },
  { id: 'c2', title: 'Les boucles', videos: [video('v3')], quizzes: [quiz('q2')] },
  { id: 'c3', title: 'Fonctions', videos: [video('v4')], quizzes: [] },
];

describe('lesson state', () => {
  it('finds the video and its chapter number', () => {
    expect(findLesson(chapters, 'v3')).toMatchObject({ chapterNumber: 2, video: { id: 'v3' } });
    expect(findLesson(chapters, 'nope')).toBeNull();
  });

  it.each([
    ['v1', { title: 'Vidéo v2', to: '/courses/c/videos/v2', required: false }],
    ['v2', { title: 'Vidéo v3', to: '/courses/c/videos/v3', required: false }],
    [
      'v3',
      {
        title: 'Quiz de fin de chapitre « Les boucles »',
        to: '/courses/c/quizzes/q2',
        required: true,
      },
    ],
    ['v4', null],
    ['nope', null],
  ])('after %s the end card offers %o (L7)', (videoId, expected) => {
    expect(nextItem('c', chapters, videoId)).toEqual(expected);
  });

  it('names quizzes as on the board', () => {
    expect(lessonQuizTitle(quiz('a', { placement: 'in_video', atSecond: 250 }))).toBe(
      'Quiz à 4:10',
    );
    expect(lessonQuizTitle(quiz('b'))).toBe('Quiz de fin de chapitre');
  });

  it('describes the current video', () => {
    expect(currentVideoNote(video('a', { creditedSeconds: 250 }))).toBe('62 % vu · validée à 90 %');
    expect(currentVideoNote(video('a', { completed: true }))).toBe('Validée');
  });

  it.each([
    [null, null],
    ['', null],
    ['abc', null],
    ['242', 242],
    ['12.5', 12.5],
  ])('?t=%s → %s', (value, expected) => {
    expect(requestedSecond(value)).toBe(expected);
  });
});
