import { describe, expect, it } from 'vitest';
import { parseProbe, probeArgs } from './ffprobe.js';

describe('ffprobe output', () => {
  it('reads the video stream and the duration', () => {
    const stdout = JSON.stringify({
      streams: [{ codec_type: 'video' }, { codec_type: 'audio' }],
      format: { duration: '30.000000' },
    });
    expect(parseProbe(stdout)).toEqual({ hasVideo: true, durationSeconds: 30 });
  });

  it('sees no video in an audio-only file', () => {
    const stdout = JSON.stringify({
      streams: [{ codec_type: 'audio' }],
      format: { duration: '5' },
    });
    expect(parseProbe(stdout)).toEqual({ hasVideo: false, durationSeconds: 5 });
  });

  it('gives a null duration when ffprobe has none', () => {
    expect(
      parseProbe('{"streams":[{"codec_type":"video"}],"format":{}}').durationSeconds,
    ).toBeNull();
  });

  it('passes the URL as the last argument', () => {
    expect(probeArgs('http://minio/x').at(-1)).toBe('http://minio/x');
  });
});
