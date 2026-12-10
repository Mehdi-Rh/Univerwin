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
  server = await createServer({ root: webRoot, logLevel: 'error', server: { port: 5212 } });
  await server.listen();
  base = server.resolvedUrls?.local[0] ?? 'http://localhost:5212/';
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
  chapters: [
    {
      id: 'ch1',
      title: 'Introduction',
      videos: [],
      quizzes: [
        {
          id: 'q1',
          chapterId: 'ch1',
          title: 'Quiz de fin · Introduction',
          placement: 'chapter_end',
          videoId: null,
          atSecond: null,
          passScore: 70,
          required: true,
          questions: [],
        },
      ],
    },
  ],
};

const learner = (n: number, over = {}) => ({
  userId: `u${n}`,
  name: `Apprenant ${n}`,
  email: `a${n}@univerwin.dz`,
  progressPercent: 62,
  lastActivityAt: new Date().toISOString(),
  quizzesPassed: 2,
  quizzesTotal: 5,
  avgBestScore: 100,
  bestScores: [],
  ...over,
});

const detail = {
  userId: 'u1',
  name: 'Sara Amrani',
  email: 'sara@univerwin.dz',
  enrolledAt: '2026-11-24T10:00:00Z',
  progressPercent: 62,
  lastActivityAt: new Date().toISOString(),
  completed: false,
  certificateCode: null,
  videos: [
    {
      videoId: 'v1',
      chapterId: 'ch1',
      title: 'Installer Python',
      durationSeconds: 300,
      creditedSeconds: 300,
      creditedPercent: 100,
      completed: true,
    },
    {
      videoId: 'v2',
      chapterId: 'ch1',
      title: 'La boucle while',
      durationSeconds: 300,
      creditedSeconds: 186,
      creditedPercent: 62,
      completed: false,
    },
  ],
  attempts: [
    {
      attemptId: 'a2',
      quizId: 'q1',
      quizTitle: 'Quiz de fin · Introduction',
      score: 100,
      passed: true,
      startedAt: '2026-11-25T10:12:20Z',
      submittedAt: '2026-11-25T10:14:00Z',
      questions: [],
    },
    {
      attemptId: 'a1',
      quizId: 'q1',
      quizTitle: 'Quiz de fin · Introduction',
      score: 67,
      passed: false,
      startedAt: '2026-11-25T10:02:55Z',
      submittedAt: '2026-11-25T10:05:00Z',
      questions: [
        {
          questionId: 'x1',
          prompt: 'Que renvoie print(3 // 2) ?',
          correct: true,
          options: [
            { optionId: 'o1', label: '1', isCorrect: true, selected: true },
            { optionId: 'o2', label: '2', isCorrect: false, selected: false },
          ],
        },
        {
          questionId: 'x2',
          prompt: 'Une variable doit-elle être déclarée ?',
          correct: false,
          options: [
            { optionId: 'o3', label: 'Oui', isCorrect: false, selected: true },
            { optionId: 'o4', label: 'Non', isCorrect: true, selected: false },
          ],
        },
      ],
    },
  ],
};

const problem = (status: number, code: string) => ({
  status,
  contentType: 'application/problem+json',
  body: JSON.stringify({ type: 'about:blank', title: 'x', status, code }),
});

type ListReply = (params: URLSearchParams) => object;

async function mockApi(
  page: Page,
  list: ListReply,
  detailReply: () => object = () => ({ json: detail }),
) {
  await page.route('**/v1/me', (route) => route.fulfill({ json: admin }));
  await page.route(`**/admin/v1/courses/${COURSE}`, (route) => route.fulfill({ json: course }));
  await page.route(`**/admin/v1/courses/${COURSE}/learners?**`, (route) =>
    route.fulfill(list(new URL(route.request().url()).searchParams)),
  );
  await page.route(`**/admin/v1/courses/${COURSE}/learners/u1`, (route) =>
    route.fulfill(detailReply()),
  );
}

const openList = (page: Page) => page.goto(`${base}admin/courses/${COURSE}/learners`);
const openDetail = (page: Page) => page.goto(`${base}admin/courses/${COURSE}/learners/u1`);
const threeLearners = () => ({
  json: {
    items: [learner(1), learner(2, { progressPercent: 100 }), learner(3, { avgBestScore: null })],
    nextCursor: null,
  },
});

for (const viewport of viewports) {
  test(`list matches the board at ${viewport.name}`, { tag: '@local' }, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await mockApi(page, threeLearners);
    await openList(page);
    await expect(page.getByText('Apprenant 1')).toBeVisible();
    await expect(page.getByText('2 / 5 quiz réussis').first()).toBeVisible();
    await expect(page.getByText('3 apprenants')).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
    await page.screenshot({
      path: path.join(shots, `32-learners-${viewport.name}.png`),
      fullPage: true,
    });
  });

  test(`detail matches the board at ${viewport.name}`, { tag: '@local' }, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await mockApi(page, threeLearners);
    await openDetail(page);
    await expect(page.getByRole('heading', { name: 'Sara Amrani' })).toBeVisible();
    await expect(page.getByText('requis · seuil 70 % · meilleur 100 %')).toBeVisible();
    await expect(page.getByText('1 / 1 réussis')).toBeVisible();
    await expect(page.getByText('1 · La boucle while')).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
    await page.screenshot({
      path: path.join(shots, `32-learner-detail-${viewport.name}.png`),
      fullPage: true,
    });
  });
}

test('sorting changes sort/order and resets the cursor', { tag: '@local' }, async ({ page }) => {
  const calls: URLSearchParams[] = [];
  await mockApi(page, (params) => {
    calls.push(params);
    return params.get('cursor')
      ? { json: { items: [learner(21)], nextCursor: null } }
      : { json: { items: [learner(1)], nextCursor: 'next-1' } };
  });
  await openList(page);
  await expect(page.getByText('Apprenant 1', { exact: true })).toBeVisible();
  expect(calls[0]?.get('sort')).toBe('progress');
  expect(calls[0]?.get('order')).toBe('desc');
  await page.getByRole('button', { name: 'Charger plus' }).click();
  await expect(page.getByText('Apprenant 21')).toBeVisible();
  expect(calls[1]?.get('cursor')).toBe('next-1');

  await page.getByRole('button', { name: 'Apprenant', exact: true }).click();
  await expect(page.getByText('Apprenant 21')).toBeHidden();
  const last = calls[calls.length - 1];
  expect(last?.get('sort')).toBe('name');
  expect(last?.get('order')).toBe('desc');
  expect(last?.has('cursor')).toBe(false);

  await page.getByRole('button', { name: 'Apprenant', exact: true }).click();
  await expect.poll(() => calls[calls.length - 1]?.get('order')).toBe('asc');
});

test('empty course shows the empty state', { tag: '@local' }, async ({ page }) => {
  await mockApi(page, () => ({ json: { items: [], nextCursor: null } }));
  await openList(page);
  await expect(page.getByText('Aucun apprenant inscrit')).toBeVisible();
  await page.screenshot({ path: path.join(shots, '32-learners-empty-desktop.png') });
});

test('list error has a retry; unknown course is not found', { tag: '@local' }, async ({ page }) => {
  let calls = 0;
  await mockApi(page, () => (++calls <= 3 ? problem(400, 'internal_error') : threeLearners()));
  await openList(page);
  await expect(page.getByRole('button', { name: 'Réessayer' })).toBeVisible();
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(page.getByText('Apprenant 1')).toBeVisible();

  await mockApi(page, () => problem(404, 'course_not_found'));
  await openList(page);
  await expect(page.getByRole('link', { name: 'Retour aux formations' })).toBeVisible();
});

test('unknown learner shows the not found message', { tag: '@local' }, async ({ page }) => {
  await mockApi(page, threeLearners, () => problem(404, 'learner_not_found'));
  await openDetail(page);
  await expect(page.getByRole('link', { name: 'Retour aux apprenants' })).toBeVisible();
});

test(
  'attempt rows expand with the keyboard and show the answers',
  { tag: '@local' },
  async ({ page }) => {
    await mockApi(page, threeLearners);
    await openDetail(page);
    const row = page.getByRole('button', { name: /Tentative 1/ });
    await expect(row).toHaveAttribute('aria-expanded', 'false');
    await row.focus();
    await page.keyboard.press('Enter');
    await expect(row).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByText('Réponse : Oui')).toBeVisible();
    await expect(page.getByText('Faux')).toBeVisible();
    await expect(page.getByText('Juste')).toBeVisible();
    await page.screenshot({
      path: path.join(shots, '32-learner-detail-open-desktop.png'),
      fullPage: true,
    });
    await page.keyboard.press('Space');
    await expect(row).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('button', { name: /Tentative 2/ })).toContainText('Meilleure');
  },
);

test('axe finds nothing on the list and the detail', { tag: '@local' }, async ({ page }) => {
  await mockApi(page, threeLearners);
  await openList(page);
  await expect(page.getByText('Apprenant 1')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await openDetail(page);
  await expect(page.getByRole('heading', { name: 'Sara Amrani' })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
