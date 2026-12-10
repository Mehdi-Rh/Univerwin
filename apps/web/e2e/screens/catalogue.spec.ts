import { expect, test, type Page, type Route } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const shots = path.resolve(webRoot, '../../docs/for-ai/design/screens');

let server: ViteDevServer;
let base: string;

test.beforeAll(async () => {
  server = await createServer({ root: webRoot, logLevel: 'error', server: { port: 5192 } });
  await server.listen();
  base = server.resolvedUrls?.local[0] ?? 'http://localhost:5192/';
});
test.afterAll(async () => server.close());

const viewports = [
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'mobile', width: 375, height: 812 },
] as const;

const learner = { id: 'l', name: 'Sara Benali', email: 'sara@univerwin.dz', role: 'learner' };
const png =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

const course = (n: number, extra = {}) => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  title: `Formation ${n}`,
  description: 'Variables, conditions et boucles, avec un quiz à la fin de chaque chapitre.',
  coverUrl: null,
  publishedAt: '2026-12-01T00:00:00Z',
  chapterCount: 3,
  videoCount: 7,
  totalDurationSeconds: 3120,
  enrolled: false,
  progressPercent: null,
  ...extra,
});

const firstPage = {
  items: [
    course(1, { enrolled: true, progressPercent: 62 }),
    course(2, { coverUrl: '/cover.png' }),
    course(3, { enrolled: true, progressPercent: 100 }),
  ],
  nextCursor: 'cursor-2',
};
const secondPage = { items: [course(4), course(5)], nextCursor: null };

type Handler = Parameters<Page['route']>[1];

async function mockApi(page: Page, catalogue: Handler) {
  await page.route('**/v1/me', (route) => route.fulfill({ json: learner }));
  await page.route('**/cover.png', (route) =>
    route.fulfill({ body: Buffer.from(png, 'base64'), contentType: 'image/png' }),
  );
  await page.route('**/v1/courses?**', catalogue);
  await page.route('**/v1/courses', catalogue);
}

const pages = (route: Route): Promise<void> => {
  const cursor = new URL(route.request().url()).searchParams.get('cursor');
  return route.fulfill({ json: cursor === 'cursor-2' ? secondPage : firstPage });
};

test(
  'Charger plus appends the next page and hides at the end',
  { tag: '@local' },
  async ({ page }) => {
    const cursors: (string | null)[] = [];
    await mockApi(page, (route, request) => {
      cursors.push(new URL(request.url()).searchParams.get('cursor'));
      return pages(route);
    });
    await page.goto(`${base}catalogue`);
    await expect(page.getByRole('article')).toHaveCount(3);
    await expect(page.getByText('3 formations affichées')).toBeVisible();
    await expect(page.getByText('Inscrit', { exact: true })).toBeVisible();
    await expect(page.getByText('Terminée', { exact: true })).toBeVisible();
    await expect(page.getByRole('progressbar', { name: 'Progression 62 %' })).toBeVisible();

    await page.getByRole('button', { name: 'Charger plus' }).click();
    await expect(page.getByRole('article')).toHaveCount(5);
    await expect(page.getByRole('button', { name: 'Charger plus' })).toHaveCount(0);
    expect(cursors).toEqual([null, 'cursor-2']);
  },
);

test(
  'cover images are lazy and a card click opens the course page',
  { tag: '@local' },
  async ({ page }) => {
    await mockApi(page, pages);
    await page.goto(`${base}catalogue`);
    await expect(page.locator('article img')).toHaveAttribute('loading', 'lazy');
    await page.getByRole('article').nth(1).click();
    await expect(page).toHaveURL(`${base}courses/00000000-0000-4000-8000-000000000002`);
  },
);

test('empty and error states', { tag: '@local' }, async ({ page }) => {
  await mockApi(page, (route) => route.fulfill({ json: { items: [], nextCursor: null } }));
  await page.goto(`${base}catalogue`);
  await expect(page.getByRole('heading', { name: 'Aucune formation publiée' })).toBeVisible();

  let fail = true;
  await page.unroute('**/v1/courses?**');
  await page.unroute('**/v1/courses');
  await mockApi(page, (route) =>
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
      : pages(route),
  );
  await page.goto(`${base}catalogue`);
  await expect(page.getByRole('alert')).toContainText('Impossible de charger les formations.', {
    timeout: 15_000,
  });
  fail = false;
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(page.getByRole('article')).toHaveCount(3);
});

for (const viewport of viewports) {
  test(`catalogue screenshots at ${viewport.width} px`, { tag: '@local' }, async ({ page }) => {
    await page.setViewportSize(viewport);
    await mockApi(page, pages);
    await page.goto(`${base}catalogue`);
    await expect(page.getByRole('article')).toHaveCount(3);
    await page.screenshot({ path: `${shots}/21-catalogue-${viewport.name}.png`, fullPage: true });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBe(0);
  });

  test(
    `catalogue loading and empty at ${viewport.width} px`,
    { tag: '@local' },
    async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.route('**/v1/me', (route) => route.fulfill({ json: learner }));
      await page.route('**/v1/courses**', () => undefined);
      await page.goto(`${base}catalogue`);
      await expect(page.getByRole('status', { name: 'Chargement' })).toBeVisible();
      await page.screenshot({ path: `${shots}/21-catalogue-loading-${viewport.name}.png` });

      await page.unroute('**/v1/courses**');
      await page.route('**/v1/courses**', (route) =>
        route.fulfill({ json: { items: [], nextCursor: null } }),
      );
      await page.goto(`${base}catalogue`);
      await expect(page.getByRole('heading', { name: 'Aucune formation publiée' })).toBeVisible();
      await page.screenshot({ path: `${shots}/21-catalogue-empty-${viewport.name}.png` });
    },
  );
}
