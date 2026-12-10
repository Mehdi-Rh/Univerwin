import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const shots = path.resolve(webRoot, '../../docs/for-ai/design/screens');

let server: ViteDevServer;
let base: string;

test.beforeAll(async () => {
  server = await createServer({ root: webRoot, logLevel: 'error', server: { port: 5193 } });
  await server.listen();
  base = server.resolvedUrls?.local[0] ?? 'http://localhost:5193/';
});
test.afterAll(async () => server.close());

const viewports = [
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'mobile', width: 375, height: 812 },
] as const;

const learner = { id: 'l', name: 'Sara Benali', email: 'sara@univerwin.dz', role: 'learner' };

const mine = (n: number, extra = {}) => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  title: `Formation ${n}`,
  coverUrl: null,
  status: 'published',
  chapterCount: 3,
  totalDurationSeconds: 3900,
  progressPercent: 25,
  nextAction: {
    kind: 'video',
    chapterId: 'c',
    videoId: `v${n}`,
    title: 'Branches et fusions',
    resumeAt: 204,
  },
  remainingVideos: 3,
  remainingRequiredQuizzes: 2,
  lastActivityAt: '2026-12-02T10:00:00Z',
  completed: false,
  certificateCode: null,
  ...extra,
});

const quizAction = { kind: 'quiz', chapterId: 'c', quizId: 'q2', title: 'Mots de passe' };
const items = (certificateCode: string | null = 'ABCD2345EFGH') => [
  mine(1, { progressPercent: 62 }),
  mine(2, { nextAction: quizAction }),
  mine(3, { progressPercent: 100, completed: true, nextAction: null, certificateCode }),
  mine(4, { progressPercent: 100, completed: true, nextAction: null, certificateCode: null }),
];

async function mockApi(page: Page, body: unknown, status = 200) {
  await page.route('**/v1/me', (route) => route.fulfill({ json: learner }));
  await page.route('**/v1/me/courses**', (route) =>
    status === 200
      ? route.fulfill({ json: body })
      : route.fulfill({
          status,
          contentType: 'application/problem+json',
          body: JSON.stringify({ type: 'about:blank', title: 'x', status, code: 'internal_error' }),
        }),
  );
}

test('resume, En cours and Terminées with the next action', { tag: '@local' }, async ({ page }) => {
  await mockApi(page, { items: items(), nextCursor: null });
  await page.goto(base);
  const resume = page.getByRole('region', { name: 'Formation 1' });
  await expect(resume).toContainText('REPRENDRE');
  await expect(resume).toContainText(
    'Il vous reste 3 vidéos et 2 quiz requis avant le certificat.',
  );
  await expect(page.getByRole('article')).toHaveCount(3);
  await expect(page.getByText('Quiz « Mots de passe » (requis)')).toBeVisible();
  await expect(page.getByText('Terminée le 2 déc. 2026').first()).toBeVisible();
  await expect(
    page.getByRole('status').filter({ hasText: 'Certificat en préparation' }),
  ).toBeVisible();
});

test(
  'next action deep-links to the video second or the quiz',
  { tag: '@local' },
  async ({ page }) => {
    await mockApi(page, { items: items(), nextCursor: null });
    await page.goto(base);
    await expect(page.getByRole('link', { name: /Reprendre/ })).toHaveAttribute(
      'href',
      '/courses/00000000-0000-4000-8000-000000000001/videos/v1?t=204',
    );
    await expect(page.getByRole('link', { name: /Faire le quiz/ })).toHaveAttribute(
      'href',
      '/courses/00000000-0000-4000-8000-000000000002/quizzes/q2',
    );
    await expect(page.getByRole('link', { name: /Voir mon certificat/ })).toHaveAttribute(
      'href',
      '/certificates/ABCD2345EFGH',
    );
  },
);

test(
  'certificate en préparation refetches until the link appears (P-10)',
  { tag: '@local' },
  async ({ page }) => {
    let calls = 0;
    await page.route('**/v1/me', (route) => route.fulfill({ json: learner }));
    await page.route('**/v1/me/courses**', (route) => {
      calls += 1;
      const code = calls >= 2 ? 'ABCD2345EFGH' : null;
      return route.fulfill({
        json: {
          items: [
            mine(3, {
              progressPercent: 100,
              completed: true,
              nextAction: null,
              certificateCode: code,
            }),
          ],
          nextCursor: null,
        },
      });
    });
    await page.goto(base);
    await expect(page.getByText('Certificat en préparation…')).toBeVisible();
    await expect(page.getByRole('link', { name: /Voir mon certificat/ })).toBeVisible({
      timeout: 15_000,
    });
    expect(calls).toBeGreaterThanOrEqual(2);
  },
);

test(
  'empty state links to the catalogue, error state retries',
  { tag: '@local' },
  async ({ page }) => {
    await mockApi(page, { items: [], nextCursor: null });
    await page.goto(base);
    await expect(
      page.getByRole('heading', { name: "Aucune formation pour l'instant" }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Voir le catalogue' }).first().click();
    await expect(page).toHaveURL(`${base}catalogue`);

    await page.unroute('**/v1/me/courses**');
    let fail = true;
    await page.route('**/v1/me/courses**', (route) =>
      fail
        ? route.fulfill({
            status: 500,
            contentType: 'application/problem+json',
            body: JSON.stringify({
              type: 'about:blank',
              title: 'x',
              status: 500,
              code: 'internal_error',
            }),
          })
        : route.fulfill({ json: { items: items(), nextCursor: null } }),
    );
    await page.goto(base);
    await expect(page.getByRole('alert')).toContainText('Impossible de charger vos formations.', {
      timeout: 15_000,
    });
    fail = false;
    await page.getByRole('button', { name: 'Réessayer' }).click();
    await expect(page.getByRole('article')).toHaveCount(3);
  },
);

for (const viewport of viewports) {
  test(`home screenshots at ${viewport.width} px`, { tag: '@local' }, async ({ page }) => {
    await page.setViewportSize(viewport);
    await mockApi(page, { items: items(), nextCursor: null });
    await page.goto(base);
    await expect(page.getByRole('article')).toHaveCount(3);
    await page.screenshot({ path: `${shots}/22-home-${viewport.name}.png`, fullPage: true });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBe(0);
  });

  test(`home loading and empty at ${viewport.width} px`, { tag: '@local' }, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.route('**/v1/me', (route) => route.fulfill({ json: learner }));
    await page.route('**/v1/me/courses**', () => undefined);
    await page.goto(base);
    await expect(page.getByRole('status', { name: 'Chargement' })).toBeVisible();
    await page.screenshot({ path: `${shots}/22-home-loading-${viewport.name}.png` });
    await page.unroute('**/v1/me/courses**');
    await page.route('**/v1/me/courses**', (route) =>
      route.fulfill({ json: { items: [], nextCursor: null } }),
    );
    await page.goto(base);
    await expect(
      page.getByRole('heading', { name: "Aucune formation pour l'instant" }),
    ).toBeVisible();
    await page.screenshot({ path: `${shots}/22-home-empty-${viewport.name}.png` });
  });
}
