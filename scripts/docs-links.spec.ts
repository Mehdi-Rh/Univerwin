import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..');
const read = (file: string) => readFileSync(join(root, file), 'utf8');
const words = (file: string) => read(file).split(/\s+/).filter(Boolean).length;

const slug = (heading: string) =>
  heading
    .toLowerCase()
    .replace(/[^\p{L}\p{N} -]/gu, '')
    .replace(/ /g, '-');

function headings(file: string): string[] {
  return read(file)
    .split('\n')
    .filter((line) => /^#{1,6} /.test(line))
    .map((line) => slug(line.replace(/^#+ /, '')));
}

function links(file: string): string[] {
  const text = read(file).replace(/```[\s\S]*?```/g, '');
  return [...text.matchAll(/\]\(([^)\s]+)\)/g)]
    .map((m) => m[1] as string)
    .filter((href) => !/^(https?:|mailto:)/.test(href));
}

describe.each(['README.md', 'STORY.md', 'DESIGN.md', 'DECISIONS.md'])('%s links', (file) => {
  it.each(links(file))('%s exists and is not under docs/', (href) => {
    const [path = '', anchor] = href.split('#');
    const target = path === '' ? file : join(dirname(file), path);
    expect(target.startsWith('docs/')).toBe(false);
    expect(existsSync(join(root, target))).toBe(true);
    if (anchor) expect(headings(target)).toContain(anchor);
  });
});

describe('deliverable docs fit one page', () => {
  it('STORY.md has at most 800 words and covers each scope point', () => {
    expect(words('STORY.md')).toBeLessThanOrEqual(800);
    const story = read('STORY.md');
    for (const topic of [
      'brief',
      'Requirements',
      'Contract',
      'Tests',
      'anti-skip',
      'Scoring',
      'Roles',
      'Certificates',
      'left out',
      'comes next',
    ]) {
      expect(story.toLowerCase()).toContain(topic.toLowerCase());
    }
  });
  it('DESIGN.md has at most 700 words', () => {
    expect(words('DESIGN.md')).toBeLessThanOrEqual(700);
  });
  it('DECISIONS.md has at most 700 words', () => {
    expect(words('DECISIONS.md')).toBeLessThanOrEqual(700);
  });
  it('README has the edtech section and no leftover FINAL or TODO notes', () => {
    expect(read('README.md')).toContain('## Edtech considerations');
    for (const file of ['README.md', 'STORY.md', 'DESIGN.md', 'DECISIONS.md']) {
      expect(read(file)).not.toMatch(/<!--|TODO/);
    }
  });
});
