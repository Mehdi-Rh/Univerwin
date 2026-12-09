import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { Provider } from '@nestjs/common';

export interface Probe {
  hasVideo: boolean;
  durationSeconds: number | null;
}

// Runs ffprobe with these arguments and returns its stdout; tests swap it for a container's ffprobe.
export type RunFfprobe = (args: string[]) => Promise<string>;

export const FFPROBE = Symbol('FFPROBE');

const run = promisify(execFile);

export const ffprobeProvider: Provider = {
  provide: FFPROBE,
  useValue: (async (args) =>
    (await run('ffprobe', args, { timeout: 120_000 })).stdout) as RunFfprobe,
};

export function probeArgs(url: string): string[] {
  return ['-v', 'error', '-show_entries', 'stream=codec_type:format=duration', '-of', 'json', url];
}

interface FfprobeJson {
  streams?: { codec_type?: string }[];
  format?: { duration?: string };
}

export function parseProbe(stdout: string): Probe {
  const json = JSON.parse(stdout) as FfprobeJson;
  const duration = Number(json.format?.duration);
  return {
    hasVideo: (json.streams ?? []).some((stream) => stream.codec_type === 'video'),
    durationSeconds: Number.isFinite(duration) ? duration : null,
  };
}
