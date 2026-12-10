import { describe, expect, it } from 'vitest';
import { buildChapters, summarize, type CourseContent } from './courses.outline.js';

// Tests courses.outline.ts: chapter order, locked quizzes, progress %, next step.
// Unit test: it tests pure functions only. No database, no Docker. Fast.
// No test here is tagged "@critical", so CI does not run this file on every push (only pnpm test does).

// Fixed chapter ids for the test data.
const ch1 = 'c1000000-0000-7000-8000-000000000001';
const ch2 = 'c2000000-0000-7000-8000-000000000002';

/** Makes a test video (60 s long). Options: completed, lastPosition. */
const video = (id: string, o: { completed?: boolean; lastPosition?: number } = {}) => ({
  id,
  title: `Video ${id}`,
  durationSeconds: 60,
  lastPosition: o.lastPosition ?? 0,
  creditedSeconds: 0,
  completed: o.completed ?? false,
});

/**
 * Makes a test quiz (pass score 70). With `videoId` it is an in-video quiz, without it an end-of-chapter quiz.
 * Options: atSecond, required (default true), passed.
 */
const quiz = (
  id: string,
  o: { videoId?: string; atSecond?: number; required?: boolean; passed?: boolean } = {},
) => ({
  id,
  title: `Quiz ${id}`,
  placement: o.videoId ? ('in_video' as const) : ('chapter_end' as const),
  videoId: o.videoId ?? null,
  atSecond: o.atSecond ?? null,
  required: o.required ?? true,
  passScore: 70,
  bestScore: o.passed ? 100 : null,
  passed: o.passed ?? false,
});

// Chapter 1: v1 (quizzes at 40 and 10), v2, end quiz; chapter 2: v3, optional end quiz, a quiz of a missing video.
/** Makes the test course. `done`: ids of completed videos. `passed`: ids of passed quizzes. */
const content = (
  o: { done?: string[]; passed?: string[]; lastPosition?: number } = {},
): CourseContent => {
  const done = (id: string) => o.done?.includes(id) ?? false;
  const passed = (id: string) => o.passed?.includes(id) ?? false;
  return {
    chapters: [
      {
        id: ch1,
        title: 'One',
        videos: [
          video('v1', { completed: done('v1'), lastPosition: o.lastPosition }),
          video('v2', { completed: done('v2') }),
        ],
        quizzes: [
          quiz('end1', { passed: passed('end1') }),
          quiz('q40', { videoId: 'v1', atSecond: 40, passed: passed('q40') }),
          quiz('q10', { videoId: 'v1', atSecond: 10, passed: passed('q10') }),
        ],
      },
      {
        id: ch2,
        title: 'Two',
        videos: [video('v3', { completed: done('v3') })],
        quizzes: [
          quiz('end2', { required: false }),
          quiz('orphan', { videoId: 'gone', atSecond: 5 }),
        ],
      },
    ],
  };
};

describe('course outline', () => {
  it('orders quizzes by video and second, the chapter-end quiz last, and drops quizzes of missing videos', () => {
    const [one, two] = buildChapters(content());
    expect(one?.videos.map((v) => v.id)).toEqual(['v1', 'v2']);
    expect(one?.quizzes.map((q) => q.id)).toEqual(['q10', 'q40', 'end1']);
    expect(two?.quizzes.map((q) => q.id)).toEqual(['end2']);
  });

  it('locks a chapter-end quiz until every video of its chapter is completed (L4)', () => {
    const lockedOf = (c: CourseContent) =>
      buildChapters(c)[0]?.quizzes.find((q) => q.id === 'end1')?.locked;
    expect(lockedOf(content({ done: ['v1'] }))).toBe(true);
    expect(lockedOf(content({ done: ['v1', 'v2'] }))).toBe(false);
    expect(buildChapters(content())[0]?.quizzes.find((q) => q.id === 'q10')?.locked).toBe(false);
  });

  it('gives zeros and no next action to a learner who is not enrolled', () => {
    expect(summarize(buildChapters(content()), false)).toEqual({
      progressPercent: 0,
      nextAction: null,
      remainingVideos: 0,
      remainingRequiredQuizzes: 0,
      completed: false,
    });
  });

  it.each([
    [
      'first video, at its last position',
      {},
      { kind: 'video', chapterId: ch1, videoId: 'v1', title: 'Video v1', resumeAt: 12.5 },
    ],
    [
      'an in-video quiz of a completed video before the next video',
      { done: ['v1'] },
      { kind: 'quiz', chapterId: ch1, quizId: 'q10', title: 'Quiz q10' },
    ],
    [
      'the chapter-end quiz once its videos are done',
      { done: ['v1', 'v2'], passed: ['q10', 'q40'] },
      { kind: 'quiz', chapterId: ch1, quizId: 'end1', title: 'Quiz end1' },
    ],
    [
      'the next chapter, skipping optional quizzes',
      { done: ['v1', 'v2'], passed: ['q10', 'q40', 'end1'] },
      { kind: 'video', chapterId: ch2, videoId: 'v3', title: 'Video v3', resumeAt: 0 },
    ],
    [
      'nothing once everything counted is done',
      { done: ['v1', 'v2', 'v3'], passed: ['q10', 'q40', 'end1'] },
      null,
    ],
  ])('next action (P-09): %s', (_, state, next) => {
    expect(
      summarize(buildChapters(content({ ...state, lastPosition: 12.5 })), true).nextAction,
    ).toEqual(next);
  });

  it('counts what is left and the % from videos and required quizzes only (A-14, L3)', () => {
    const summary = summarize(buildChapters(content({ done: ['v1'], passed: ['q10'] })), true);
    expect(summary).toMatchObject({
      progressPercent: 33,
      remainingVideos: 2,
      remainingRequiredQuizzes: 2,
      completed: false,
    });
  });

  it('is completed when every video is done and every required quiz passed', () => {
    const summary = summarize(
      buildChapters(content({ done: ['v1', 'v2', 'v3'], passed: ['q10', 'q40', 'end1'] })),
      true,
    );
    expect(summary).toMatchObject({
      progressPercent: 100,
      remainingVideos: 0,
      remainingRequiredQuizzes: 0,
      completed: true,
    });
  });

  it('is not completed when nothing counts', () => {
    const empty = { chapters: [{ id: ch1, title: 'One', videos: [], quizzes: [] }] };
    expect(summarize(buildChapters(empty), true)).toMatchObject({
      progressPercent: 0,
      completed: false,
    });
  });
});
