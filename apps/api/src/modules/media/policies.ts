import { coverKeyPrefix } from '../content/policies.js';
import type { Probe } from './ffprobe.js';

// A-10: MP4 only, at most 500 MB; covers JPEG/PNG/WebP.
export const VIDEO_CONTENT_TYPE = 'video/mp4';
export const MAX_VIDEO_BYTES = 500 * 1024 * 1024;

const coverExtensions = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as const;
export type CoverContentType = keyof typeof coverExtensions;

// Each upload gets a new key, so an old upload URL can never overwrite a later file.
export function videoKey(videoId: string, uploadId: string): string {
  return `videos/${videoId}/${uploadId}.mp4`;
}

export function coverKey(courseId: string, uploadId: string, type: CoverContentType): string {
  return `${coverKeyPrefix(courseId)}${uploadId}.${coverExtensions[type]}`;
}

export type ProbeVerdict =
  | { status: 'ready'; durationSeconds: number; sizeBytes: number }
  | { status: 'failed'; failureReason: string };

const failed = (failureReason: string): ProbeVerdict => ({ status: 'failed', failureReason });

// 05 "Upload safety": a presigned PUT can't cap the size, so the worker checks it with the stream.
// `probe` is null when ffprobe could not read the file.
export function probeVerdict(sizeBytes: number | null, probe: Probe | null): ProbeVerdict {
  if (sizeBytes === null) return failed('The file was not uploaded.');
  if (sizeBytes > MAX_VIDEO_BYTES) return failed('The file is larger than 500 MB.');
  if (!probe) return failed('The file is not a readable video.');
  if (!probe.hasVideo) return failed('The file has no video stream.');
  if (probe.durationSeconds === null || probe.durationSeconds <= 0) {
    return failed('The video has no duration.');
  }
  // The column is numeric(10, 3).
  const durationSeconds = Math.round(probe.durationSeconds * 1000) / 1000;
  return { status: 'ready', durationSeconds, sizeBytes };
}
