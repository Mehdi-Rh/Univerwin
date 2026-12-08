import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const script = join(import.meta.dirname, 'check-css.sh');

function checkCss(fileName: string, content: string): number | null {
  const dir = mkdtempSync(join(tmpdir(), 'check-css-'));
  writeFileSync(join(dir, fileName), content);
  return spawnSync('bash', [script, dir]).status;
}

describe('check-css', () => {
  it.each([
    ['ml-2', 'Card.tsx', '<div className="ml-2" />'],
    ['text-right', 'Card.tsx', '<p className="font-bold text-right">x</p>'],
    ['left:', 'card.css', '.card { left: 0; }'],
  ])('flags %s', (_name, fileName, content) => {
    expect(checkCss(fileName, content)).toBe(1);
  });

  it.each([
    ['ms-2', 'Card.tsx', '<div className="ms-2" />'],
    ['text-start', 'Card.tsx', '<p className="font-bold text-start">x</p>'],
  ])('accepts %s', (_name, fileName, content) => {
    expect(checkCss(fileName, content)).toBe(0);
  });
});
