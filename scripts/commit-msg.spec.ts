import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const hook = join(import.meta.dirname, '..', '.githooks', 'commit-msg');

function runHook(message: string): number | null {
  const file = join(mkdtempSync(join(tmpdir(), 'commit-msg-')), 'COMMIT_EDITMSG');
  writeFileSync(file, message);
  return spawnSync('sh', [hook, file]).status;
}

describe('commit-msg hook', () => {
  it('accepts a one-line conventional message', () => {
    expect(runHook('chore(repo): init monorepo\n')).toBe(0);
  });

  it('ignores git comment lines', () => {
    expect(runHook('chore(repo): init monorepo\n# Please enter the commit message\n')).toBe(0);
  });

  it('rejects a body line', () => {
    expect(runHook('chore(repo): init monorepo\n\nMore details here.\n')).toBe(1);
  });

  it('rejects a Co-Authored-By trailer', () => {
    expect(runHook('chore(repo): init monorepo\n\nCo-Authored-By: Someone <a@b.c>\n')).toBe(1);
  });

  it('rejects an unknown type', () => {
    expect(runHook('feature(repo): init monorepo\n')).toBe(1);
  });

  it('rejects a missing scope', () => {
    expect(runHook('chore: init monorepo\n')).toBe(1);
  });
});
