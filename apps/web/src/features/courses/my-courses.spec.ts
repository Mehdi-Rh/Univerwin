import type { LearnerMyCourse } from '@univerwin/contracts/types';
import { describe, expect, it } from 'vitest';
import {
  actionLabel,
  certificateState,
  formatDay,
  hasCertificatePending,
  nextStepText,
  resumeText,
  splitMyCourses,
} from './my-courses';
import { formatClock, nextActionLabel, nextActionPath, remainingText } from './next-action';

const course = (id: string, extra: Partial<LearnerMyCourse> = {}): LearnerMyCourse => ({
  id,
  title: id,
  coverUrl: null,
  status: 'published',
  chapterCount: 3,
  totalDurationSeconds: 3000,
  progressPercent: 40,
  nextAction: null,
  remainingVideos: 1,
  remainingRequiredQuizzes: 0,
  lastActivityAt: '2026-12-02T10:00:00Z',
  completed: false,
  certificateCode: null,
  ...extra,
});
const video = {
  kind: 'video',
  chapterId: 'c',
  videoId: 'v1',
  title: 'La boucle while',
  resumeAt: 242,
} as const;
const quiz = { kind: 'quiz', chapterId: 'c', quizId: 'q1', title: 'Mots de passe' } as const;

describe('splitMyCourses', () => {
  it('resumes the first open course, lists the other open ones, then the completed ones', () => {
    const { resume, inProgress, completed } = splitMyCourses([
      course('a'),
      course('done', { completed: true }),
      course('b'),
    ]);
    expect(resume?.id).toBe('a');
    expect(inProgress.map((c) => c.id)).toEqual(['b']);
    expect(completed.map((c) => c.id)).toEqual(['done']);
  });

  it('has no resume card when everything is completed or nothing is enrolled', () => {
    expect(splitMyCourses([course('x', { completed: true })]).resume).toBeNull();
    expect(splitMyCourses([])).toEqual({ resume: null, inProgress: [], completed: [] });
  });
});

describe('next action', () => {
  it('deep-links to the video at the second, or to the quiz', () => {
    expect(nextActionPath('c1', video)).toBe('/courses/c1/videos/v1?t=242');
    expect(nextActionPath('c1', quiz)).toBe('/courses/c1/quizzes/q1');
  });

  it.each([
    [video, 'Continuer : La boucle while à 4:02'],
    [{ ...video, resumeAt: 0 }, 'Continuer : La boucle while'],
    [quiz, 'Faire le quiz : Mots de passe'],
  ])('labels %j', (action, label) => {
    expect(nextActionLabel(action)).toBe(label);
  });

  it.each([
    [video, 'Continuer'],
    [quiz, 'Faire le quiz'],
    [null, 'Continuer'],
  ])('button for %j', (action, label) => {
    expect(actionLabel(action)).toBe(label);
  });

  it('texts', () => {
    expect(nextStepText(quiz)).toBe('Quiz « Mots de passe » (requis)');
    expect(nextStepText(video)).toBe('Vidéo « La boucle while »');
    expect(resumeText(video)).toBe('La boucle while · à 4:02');
    expect(resumeText(null)).toBeNull();
  });

  it.each([
    [0, '0:00'],
    [242, '4:02'],
    [3725, '62:05'],
  ])('formatClock %i → %s', (seconds, text) => {
    expect(formatClock(seconds)).toBe(text);
  });
});

describe('remainingText', () => {
  it.each([
    [{ remainingVideos: 3, remainingRequiredQuizzes: 2 }, '3 vidéos et 2 quiz requis'],
    [{ remainingVideos: 1, remainingRequiredQuizzes: 1 }, '1 vidéo et 1 quiz requis'],
    [{ remainingVideos: 0, remainingRequiredQuizzes: 2 }, '2 quiz requis'],
    [{ remainingVideos: 2, remainingRequiredQuizzes: 0 }, '2 vidéos'],
    [{ remainingVideos: 0, remainingRequiredQuizzes: 0 }, null],
  ])('%j', (counts, text) => {
    expect(remainingText(counts)).toBe(text);
  });
});

describe('certificate (P-10)', () => {
  it('is preparing until the code exists, and refetching stops then', () => {
    const preparing = course('p', { completed: true });
    const ready = course('r', { completed: true, certificateCode: 'ABCD' });
    expect(certificateState(preparing)).toBe('preparing');
    expect(certificateState(ready)).toBe('ready');
    expect(hasCertificatePending([course('open'), preparing])).toBe(true);
    expect(hasCertificatePending([course('open'), ready])).toBe(false);
  });
});

it('formatDay writes the French short date', () => {
  expect(formatDay('2026-12-02T10:00:00Z')).toBe('2 déc. 2026');
});
