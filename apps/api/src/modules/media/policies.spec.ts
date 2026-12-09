import { describe, expect, it } from 'vitest';
import { coverKey, MAX_VIDEO_BYTES, probeVerdict, videoKey } from './policies.js';

const video = { hasVideo: true, durationSeconds: 30.0333 };

describe('probeVerdict', () => {
  it('makes a readable video ready with its duration (3 decimals) and size', () => {
    expect(probeVerdict(1000, video)).toEqual({
      status: 'ready',
      durationSeconds: 30.033,
      sizeBytes: 1000,
    });
  });

  it('accepts exactly 500 MB and fails one byte more (A-10)', () => {
    expect(probeVerdict(MAX_VIDEO_BYTES, video).status).toBe('ready');
    expect(probeVerdict(MAX_VIDEO_BYTES + 1, video)).toEqual({
      status: 'failed',
      failureReason: 'The file is larger than 500 MB.',
    });
  });

  it('fails a missing object', () => {
    expect(probeVerdict(null, null)).toEqual({
      status: 'failed',
      failureReason: 'The file was not uploaded.',
    });
  });

  it('fails a file ffprobe cannot read', () => {
    expect(probeVerdict(10, null)).toMatchObject({
      failureReason: 'The file is not a readable video.',
    });
  });

  it('fails a file with no video stream (e.g. audio only)', () => {
    expect(probeVerdict(10, { hasVideo: false, durationSeconds: 12 })).toMatchObject({
      failureReason: 'The file has no video stream.',
    });
  });

  it('fails a video with no or zero duration', () => {
    for (const durationSeconds of [null, 0]) {
      expect(probeVerdict(10, { hasVideo: true, durationSeconds })).toMatchObject({
        failureReason: 'The video has no duration.',
      });
    }
  });
});

describe('storage keys', () => {
  it('puts each video upload under its own key', () => {
    expect(videoKey('v1', 'u1')).toBe('videos/v1/u1.mp4');
  });

  it('puts covers under the course cover prefix with the type extension', () => {
    expect(coverKey('c1', 'u1', 'image/jpeg')).toBe('courses/c1/cover/u1.jpg');
    expect(coverKey('c1', 'u1', 'image/webp')).toBe('courses/c1/cover/u1.webp');
  });
});
