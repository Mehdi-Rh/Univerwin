import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const shots = path.resolve(webRoot, '../../docs/for-ai/design/screens');

let server: ViteDevServer;
let base: string;

test.beforeAll(async () => {
  server = await createServer({ root: webRoot, logLevel: 'error', server: { port: 5211 } });
  await server.listen();
  base = server.resolvedUrls?.local[0] ?? 'http://localhost:5211/';
});
test.afterAll(async () => server.close());

const viewports = [
  { name: 'desktop', width: 1280, height: 1400 },
  { name: 'mobile', width: 375, height: 812 },
] as const;

const admin = { id: 'a', name: 'Amel Haddad', email: 'amel@univerwin.dz', role: 'admin' };
const COURSE = 'course-1';
const course = {
  id: COURSE,
  title: 'Python débutant',
  description: 'd',
  status: 'published',
  coverKey: null,
  coverUrl: null,
  publishedAt: null,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  chapters: [],
};

const stats = {
  courseId: COURSE,
  enrolled: 3,
  chapters: [
    { chapterId: 'c1', title: 'Introduction', completed: 3, completionRate: 100 },
    { chapterId: 'c2', title: 'Les boucles', completed: 1, completionRate: 33 },
  ],
  quizzes: [
    {
      quizId: 'q1',
      chapterId: 'c1',
      title: 'Quiz de fin · Introduction',
      attempted: 3,
      passed: 3,
      passRate: 100,
      mostMissed: {
        questionId: 'x',
        prompt: 'Une variable doit-elle être déclarée ?',
        correctRate: 50,
      },
    },
    {
      quizId: 'q2',
      chapterId: 'c2',
      title: 'Quiz à 4:10',
      attempted: 0,
      passed: 0,
      passRate: null,
      mostMissed: null,
    },
  ],
  videos: [
    {
      videoId: 'v1',
      chapterId: 'c1',
      title: 'La boucle while',
      started: 2,
      dropOff: [2, 2, 2, 2, 2, 2, 1, 1, 1, 1],
    },
    {
      videoId: 'v2',
      chapterId: 'c1',
      title: 'La boucle for',
      started: 0,
      dropOff: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
  ],
};

const problem = (status: number, code: string) => ({
  status,
  contentType: 'application/problem+json',
  body: JSON.stringify({ type: 'about:blank', title: 'x', status, code }),
});

async function mockApi(page: Page, statsReply: () => object) {
  await page.route('**/v1/me', (route) => route.fulfill({ json: admin }));
  await page.route(`**/admin/v1/courses/${COURSE}`, (route) => route.fulfill({ json: course }));
  await page.route(`**/admin/v1/courses/${COURSE}/stats`, (route) => route.fulfill(statsReply()));
}

const open = (page: Page) => page.goto(`${base}admin/courses/${COURSE}/stats`);

for (const viewport of viewports) {
  test(`shows the board at ${viewport.name}`, { tag: '@local' }, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await mockApi(page, () => ({ json: stats }));
    await open(page);
    await expect(page.getByRole('heading', { name: 'Python débutant' })).toBeVisible();
    await expect(page.getByText('Une variable doit-elle être déclarée ?')).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
    await page.screenshot({
      path: path.join(shots, `31-stats-${viewport.name}.png`),
      fullPage: true,
    });
  });
}

test(
  'names the biggest drop in a sentence, with a text alternative',
  { tag: '@local' },
  async ({ page }) => {
    await mockApi(page, () => ({ json: stats }));
    await open(page);
    await expect(
      page.getByText('Plus forte baisse à 60 % de la vidéo (2 → 1 apprenant) · barre foncée'),
    ).toBeVisible();
    await expect(
      page.getByRole('img', { name: /par tranche de 10 %.*2, 2, 2, 2, 2, 2, 1, 1, 1, 1/ }),
    ).toBeVisible();
    await expect(page.getByTitle('60–70 % de la vidéo : 1 apprenant')).toBeVisible();
    await expect(page.getByText('3 / 3').first()).toBeVisible();
    await expect(page.getByText('Pas encore de données : aucune tentative.')).toBeVisible();
    await expect(
      page.getByText('Pas encore de données : personne n’a démarré cette vidéo.'),
    ).toBeVisible();
  },
);

test('a course with no enrolment shows every empty state', { tag: '@local' }, async ({ page }) => {
  await mockApi(page, () => ({
    json: { ...stats, enrolled: 0, chapters: [], quizzes: [], videos: [] },
  }));
  await open(page);
  await expect(page.getByText('Pas encore de données. Les chiffres apparaissent')).toHaveCount(3);
  await page.screenshot({ path: path.join(shots, '31-stats-empty-desktop.png'), fullPage: true });
});

test('shows the error state with a retry', { tag: '@local' }, async ({ page }) => {
  let calls = 0;
  await mockApi(page, () => (++calls <= 3 ? problem(400, 'internal_error') : { json: stats }));
  await open(page);
  await expect(page.getByRole('button', { name: 'Réessayer' })).toBeVisible();
  await page.screenshot({ path: path.join(shots, '31-stats-error-desktop.png') });
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(page.getByText('La boucle while')).toBeVisible();
});

test('an unknown course shows the not found message', { tag: '@local' }, async ({ page }) => {
  await mockApi(page, () => problem(404, 'course_not_found'));
  await open(page);
  await expect(page.getByRole('link', { name: 'Retour aux formations' })).toBeVisible();
});

test('keyboard reaches the tabs and axe finds nothing', { tag: '@local' }, async ({ page }) => {
  await mockApi(page, () => ({ json: stats }));
  await open(page);
  await expect(page.getByRole('heading', { name: 'Python débutant' })).toBeVisible();
  await page.getByRole('link', { name: 'Contenu' }).focus();
  await expect(page.getByRole('link', { name: 'Contenu' })).toBeFocused();
  await expect(page.getByRole('link', { name: 'Statistiques' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});
