import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..');
const read = (file: string) => readFileSync(join(root, file), 'utf8');
const words = (file: string) => read(file).split(/\s+/).filter(Boolean).length;

/** Markdown files under a folder (repo-relative paths), or none when the folder does not exist yet. */
function mdUnder(dir: string): string[] {
  if (!existsSync(join(root, dir))) return [];
  return readdirSync(join(root, dir), { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.md'))
    .map((name) => join(dir, name))
    .sort();
}
const atRoot = (files: string[]) => files.filter((file) => existsSync(join(root, file)));

// Human docs: deliverables and one-pagers for reviewers. They never send readers to working notes.
const onePagers = mdUnder('docs/one-pagers');
const humanDocs = [...atRoot(['README.md', 'DESIGN.md']), ...onePagers, ...mdUnder('docs/annex')];
// AI docs: for agents and future sessions. They may point into docs/brainstorming/.
const aiDocs = [...atRoot(['CLAUDE.md']), ...mdUnder('docs/for-ai')];

const slug = (heading: string) =>
  heading
    .toLowerCase()
    .replace(/[^\p{L}\p{N} -]/gu, '')
    .replace(/ /g, '-');

function headings(file: string): string[] {
  return read(file)
    .replace(/```[\s\S]*?```/g, '')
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

/** Every link problem in a file: missing target, missing heading, or (human docs) a link into brainstorming. */
function brokenLinks(file: string, human: boolean): string[] {
  const problems: string[] = [];
  for (const href of links(file)) {
    const [path = '', anchor] = href.split('#');
    const target = path === '' ? file : join(dirname(file), decodeURIComponent(path));
    if (!existsSync(join(root, target))) {
      problems.push(`${href}: file not found`);
      continue;
    }
    if (human && target.startsWith('docs/brainstorming')) {
      problems.push(`${href}: human docs must not link to docs/brainstorming`);
    }
    const isMarkdown = statSync(join(root, target)).isFile() && target.endsWith('.md');
    if (anchor && isMarkdown && !headings(target).includes(anchor)) {
      problems.push(`${href}: heading #${anchor} not found in ${target}`);
    }
  }
  return problems;
}

describe('doc links', () => {
  it.each(humanDocs)('%s: every link and heading exists, none goes to brainstorming', (file) => {
    expect(brokenLinks(file, true)).toEqual([]);
  });
  it.each(aiDocs.length > 0 ? aiDocs : ['(no AI docs yet)'])(
    '%s: every link and heading exists',
    (file) => {
      if (!existsSync(join(root, file))) return;
      expect(brokenLinks(file, false)).toEqual([]);
    },
  );
});

describe('deliverable docs fit one page', () => {
  it('docs/one-pagers/story.md has at most 800 words and covers each scope point', () => {
    expect(words('docs/one-pagers/story.md')).toBeLessThanOrEqual(800);
    const story = read('docs/one-pagers/story.md');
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
  it('README.md has at most 1000 words and starts with the "Read this first" table', () => {
    expect(words('README.md')).toBeLessThanOrEqual(1000);
    expect(read('README.md').indexOf('## Read this first')).toBeLessThan(
      read('README.md').indexOf('## Run it'),
    );
  });
  it('docs/one-pagers/decisions-and-assumptions.md has at most 700 words', () => {
    expect(words('docs/one-pagers/decisions-and-assumptions.md')).toBeLessThanOrEqual(700);
  });
  it.each(onePagers.length > 0 ? onePagers : ['(no one-pagers yet)'])(
    '%s has at most 800 words',
    (file) => {
      if (!existsSync(join(root, file))) return;
      expect(words(file)).toBeLessThanOrEqual(800);
    },
  );
  it('README has the edtech section and human docs have no leftover FINAL or TODO notes', () => {
    expect(read('README.md')).toContain('## Edtech considerations');
    for (const file of [...atRoot(['README.md', 'DESIGN.md']), ...onePagers]) {
      expect(read(file), file).not.toMatch(/<!--|TODO/);
    }
  });
});
