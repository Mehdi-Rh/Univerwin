import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..');

/** Runs verify-task.sh with a fake `pnpm` that fails on one subcommand; returns the exit code and the calls. */
function runWithFakePnpm(failOn: string) {
  const dir = mkdtempSync(join(tmpdir(), 'verify-task-'));
  const log = join(dir, 'calls.txt');
  writeFileSync(log, '');
  const fake = join(dir, 'pnpm');
  writeFileSync(
    fake,
    `#!/usr/bin/env bash\necho "$*" >> "${log}"\n[ "$1" = "${failOn}" ] && exit 1\nexit 0\n`,
  );
  chmodSync(fake, 0o755);
  const result = spawnSync('bash', ['scripts/verify-task.sh'], {
    cwd: root,
    env: { ...process.env, PATH: `${dir}:${process.env.PATH ?? ''}` },
  });
  return { status: result.status, calls: readFileSync(log, 'utf8').trim().split('\n') };
}

describe('verify-task.sh', () => {
  it.each(['lint', 'typecheck', 'check', 'check:gen'])(
    'stops with a failure when `pnpm %s` fails, before any test runs',
    (step) => {
      const { status, calls } = runWithFakePnpm(step);
      expect(status).not.toBe(0);
      expect(calls.at(-1)).toBe(step);
      expect(calls.some((call) => call.startsWith('exec vitest'))).toBe(false);
    },
  );

  it('runs the tests when every static check passes', () => {
    const { status, calls } = runWithFakePnpm('none');
    expect(status).toBe(0);
    expect(calls.slice(0, 4)).toEqual(['lint', 'typecheck', 'check', 'check:gen']);
    expect(calls.some((call) => call.startsWith('exec vitest') || call === 'test')).toBe(true);
  });
});
