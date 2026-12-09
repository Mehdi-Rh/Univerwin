import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

const apiDir = join(import.meta.dirname, '..');

// Starts a built entry point, waits for its ready log, sends SIGTERM and returns the exit code.
async function bootAndStop(entry: string, readyLog: string): Promise<number | null> {
  const child = spawn('node', [join('dist', entry)], {
    cwd: apiDir,
    // Postgres, Valkey and MinIO are only needed by requests, so boot needs the variables, not the servers.
    env: {
      ...process.env,
      PORT: '0',
      NO_COLOR: '1',
      DATABASE_URL: 'postgres://boot@127.0.0.1:1/boot',
      VALKEY_URL: 'redis://127.0.0.1:1',
      S3_INTERNAL_ENDPOINT: 'http://127.0.0.1:1',
      S3_PUBLIC_ENDPOINT: 'http://127.0.0.1:1',
      S3_REGION: 'us-east-1',
      S3_BUCKET: 'boot',
      S3_ACCESS_KEY: 'boot',
      S3_SECRET_KEY: 'boot-secret',
    },
  });
  let output = '';
  const exited = once(child, 'exit') as Promise<[number | null, NodeJS.Signals | null]>;
  await new Promise<void>((resolve, reject) => {
    child.stdout.on('data', (chunk: Buffer) => {
      output += chunk.toString();
      if (output.includes(readyLog)) resolve();
    });
    void exited.then(() => reject(new Error(`${entry} exited before "${readyLog}":\n${output}`)));
  });
  child.kill('SIGTERM');
  const [code] = await exited;
  return code;
}

describe('entry points', () => {
  beforeAll(() => {
    execFileSync('pnpm', ['build'], { cwd: apiDir });
  });

  it('boots the HTTP API and stops cleanly on SIGTERM', async () => {
    expect(await bootAndStop('main.js', 'API listening on')).toBe(0);
  });

  it('boots the worker and stops cleanly on SIGTERM', async () => {
    expect(await bootAndStop('worker.js', 'Worker ready')).toBe(0);
  });
});
