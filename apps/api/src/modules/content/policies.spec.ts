import { describe, expect, it } from 'vitest';
import { canArchive, canPublish, isCoverKeyOf, isExactOrder, publishBlockers } from './policies.js';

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
