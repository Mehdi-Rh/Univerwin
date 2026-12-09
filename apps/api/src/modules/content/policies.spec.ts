import { describe, expect, it } from 'vitest';
import {
  canArchive,
  canPublish,
  hasCorrectOption,
  isCoverKeyOf,
  isExactOrder,
  isWithinVideo,
  mergePlacement,
  placementIssues,
  publishBlockers,
  type QuizPlacement,
} from './policies.js';

const chapterId = '0193a000-0000-7000-8000-000000000001';
const otherChapterId = '0193a000-0000-7000-8000-000000000002';
const courseId = '0193a000-0000-7000-8000-0000000000c1';

describe('course lifecycle (A-04)', () => {
  it('publishes from draft or archived, not when already published', () => {
    expect(canPublish('draft')).toBe(true);
    expect(canPublish('archived')).toBe(true);
    expect(canPublish('published')).toBe(false);
  });

  it('archives only a published course', () => {
    expect(canArchive('published')).toBe(true);
    expect(canArchive('draft')).toBe(false);
    expect(canArchive('archived')).toBe(false);
  });
});

describe('publish blockers', () => {
  it('blocks a course with no chapter', () => {
    expect(publishBlockers([])).toEqual([{ reason: 'course_empty' }]);
  });

  it('blocks a chapter with no video and no quiz', () => {
    expect(publishBlockers([{ id: chapterId, videos: [], quizCount: 0 }])).toEqual([
      { reason: 'chapter_empty', chapterId },
    ]);
  });

  it('accepts a chapter holding only a quiz', () => {
    expect(publishBlockers([{ id: chapterId, videos: [], quizCount: 1 }])).toEqual([]);
  });

  it('names every video that is not ready, in order', () => {
    const blockers = publishBlockers([
      {
        id: chapterId,
        videos: [
          { id: 'v-ready', status: 'ready' },
          { id: 'v-processing', status: 'processing' },
        ],
        quizCount: 0,
      },
      {
        id: otherChapterId,
        videos: [
          { id: 'v-uploading', status: 'uploading' },
          { id: 'v-failed', status: 'failed' },
        ],
        quizCount: 0,
      },
    ]);
    expect(blockers).toEqual([
      { reason: 'video_not_ready', chapterId, videoId: 'v-processing' },
      { reason: 'video_not_ready', chapterId: otherChapterId, videoId: 'v-uploading' },
      { reason: 'video_not_ready', chapterId: otherChapterId, videoId: 'v-failed' },
    ]);
  });

  it('has no blocker when every video is ready', () => {
    expect(
      publishBlockers([{ id: chapterId, videos: [{ id: 'v', status: 'ready' }], quizCount: 0 }]),
    ).toEqual([]);
  });
});

describe('cover key', () => {
  it("accepts a key under the course's own cover prefix", () => {
    expect(isCoverKeyOf(courseId, `courses/${courseId}/cover/abc.png`)).toBe(true);
  });

  it("refuses another course's key or a path that climbs out", () => {
    expect(isCoverKeyOf(courseId, `courses/${chapterId}/cover/abc.png`)).toBe(false);
    expect(isCoverKeyOf(courseId, `courses/${courseId}/cover/../../x/cover/a.png`)).toBe(false);
    expect(isCoverKeyOf(courseId, `videos/${courseId}.mp4`)).toBe(false);
  });
});

describe('reorder (06b order_mismatch)', () => {
  const [a, b, c] = ['a', 'b', 'c'];

  it('accepts the same ids in any order', () => {
    expect(isExactOrder([c, a, b], [a, b, c])).toBe(true);
  });

  it('refuses a missing, an extra or a repeated id', () => {
    expect(isExactOrder([a, b], [a, b, c])).toBe(false);
    expect(isExactOrder([a, b, c, 'd'], [a, b, c])).toBe(false);
    expect(isExactOrder([a, b, b], [a, b, c])).toBe(false);
    expect(isExactOrder([a, a], [a])).toBe(false);
  });
});

describe('quiz placement (FR-ADM-6)', () => {
  const videoId = '0193a000-0000-7000-8000-000000000001';
  const inVideo: QuizPlacement = { placement: 'in_video', videoId, atSecond: 30 };
  const end: QuizPlacement = { placement: 'chapter_end', videoId: null, atSecond: null };

  it('accepts an in-video quiz with a video and a second, an end quiz with neither', () => {
    expect(placementIssues(inVideo)).toEqual([]);
    expect(placementIssues(end)).toEqual([]);
  });

  it('asks an in-video quiz for its video and second', () => {
    const issues = placementIssues({ placement: 'in_video', videoId: null, atSecond: null });
    expect(issues.map((issue) => issue.path)).toEqual(['body.videoId', 'body.atSecond']);
  });

  it('refuses a video or a second on an end-of-chapter quiz', () => {
    const issues = placementIssues({ placement: 'chapter_end', videoId, atSecond: 5 });
    expect(issues.map((issue) => issue.path)).toEqual(['body.videoId', 'body.atSecond']);
  });

  it('keeps the video when only the second changes', () => {
    expect(mergePlacement(inVideo, { atSecond: 10 })).toEqual({ ...inVideo, atSecond: 10 });
  });

  it('drops the video when the quiz moves to the end of the chapter', () => {
    expect(mergePlacement(inVideo, { placement: 'chapter_end' })).toEqual(end);
  });

  it('takes the video and second from the body when an end quiz moves into a video', () => {
    expect(mergePlacement(end, { placement: 'in_video', videoId, atSecond: 30 })).toEqual(inVideo);
    expect(placementIssues(mergePlacement(end, { placement: 'in_video' }))).toHaveLength(2);
  });

  it('places the quiz strictly before the end of the video', () => {
    expect(isWithinVideo(0, 60)).toBe(true);
    expect(isWithinVideo(59, 60)).toBe(true);
    expect(isWithinVideo(60, 60)).toBe(false);
    expect(isWithinVideo(30, 30.5)).toBe(true);
  });
});

describe('question options (A-08)', () => {
  it('needs at least one correct option', () => {
    expect(hasCorrectOption([{ isCorrect: false }, { isCorrect: true }])).toBe(true);
    expect(hasCorrectOption([{ isCorrect: false }, { isCorrect: false }])).toBe(false);
  });
});
