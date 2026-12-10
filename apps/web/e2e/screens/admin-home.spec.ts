import { expect, test, type Page, type Route } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const shots = path.resolve(webRoot, '../../docs/for-ai/design/screens');

let server: ViteDevServer;
let base: string;

test.beforeAll(async () => {
  server = await createServer({ root: webRoot, logLevel: 'error', server: { port: 5198 } });
  await server.listen();
  base = server.resolvedUrls?.local[0] ?? 'http://localhost:5198/';
});
test.afterAll(async () => server.close());

const viewports = [
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'mobile', width: 375, height: 812 },
] as const;

const admin = { id: 'a', name: 'Amel Haddad', email: 'amel@univerwin.dz', role: 'admin' };
const summary = { learners: 3, active7d: 2, avgCompletion: 61, avgScore: 80 };

const row = (n: number, status: string, extra = {}) => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  title: `Formation ${n}`,
  status,
  coverUrl: null,
  updatedAt: '2026-12-01T00:00:00Z',
  enrolled: 3,
  active7d: 2,
  completed: 1,
  completionRate: 33,
  avgScore: 83,
  ...extra,
});
const all = [
  row(1, 'published'),
  row(2, 'published', {
    enrolled: 2,
    active7d: 1,
    completed: 0,
    completionRate: 0,
    avgScore: null,
  }),
  row(3, 'draft', { enrolled: 0, active7d: 0, completed: 0, completionRate: null, avgScore: null }),
  row(4, 'archived', { enrolled: 1, active7d: 0, completed: 1, completionRate: 100 }),
];

const problem = (status: number, code: string, extra = {}) => ({
  status,
  contentType: 'application/problem+json',
  body: JSON.stringify({ type: 'about:blank', title: 'x', status, code, ...extra }),
});

type Handler = (route: Route) => Promise<void>;

async function mockApi(page: Page, list: Handler) {
  await page.route('**/v1/me', (route) => route.fulfill({ json: admin }));
  await page.route('**/admin/v1/courses?**', list);
  await page.route('**/admin/v1/courses', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({ status: 201, json: { id: 'new-1', title: 'Introduction à SQL' } })
      : list(route),
  );
}

const byStatus: Handler = (route) => {
  const status = new URL(route.request().url()).searchParams.get('status');
  const items = status ? all.filter((course) => course.status === status) : all;
  return route.fulfill({ json: { items, nextCursor: null, summary } });
};

test('shows 4 indicators with counts and the course table', { tag: '@local' }, async ({ page }) => {
  await mockApi(page, byStatus);
  await page.goto(`${base}admin`);
  await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible();
  await expect(page.getByText('2 / 3', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('67 % · une activité vidéo ou quiz')).toBeVisible();
  await expect(page.getByText('61 %', { exact: true })).toBeVisible();
  await expect(page.getByText('80 %', { exact: true })).toBeVisible();
  const table = page.getByRole('table', { name: 'Formations' });
  await expect(table.getByRole('row')).toHaveCount(5);
  await expect(table.getByRole('row').nth(1)).toContainText('1 / 3 terminées');
  await expect(table.getByRole('row').nth(3)).toContainText('Brouillon');
  await expect(table.getByRole('link', { name: 'Formation 1' })).toHaveAttribute(
    'href',
    '/admin/courses/00000000-0000-4000-8000-000000000001',
  );
});

test('tabs filter through the status param of the API', { tag: '@local' }, async ({ page }) => {
  const asked: (string | null)[] = [];
  await mockApi(page, (route) => {
    asked.push(new URL(route.request().url()).searchParams.get('status'));
    return byStatus(route);
  });
  await page.goto(`${base}admin`);
  await expect(page.getByRole('row')).toHaveCount(5);
  await page.getByRole('link', { name: 'Brouillons' }).click();
  await expect(page).toHaveURL(/status=draft/);
  await expect(page.getByRole('row')).toHaveCount(2);
  await expect(page.getByRole('link', { name: 'Brouillons' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  expect(asked).toEqual([null, 'draft']);
});

test('Charger plus appends the next page', { tag: '@local' }, async ({ page }) => {
  await mockApi(page, (route) => {
    const cursor = new URL(route.request().url()).searchParams.get('cursor');
    return route.fulfill({
      json: cursor
        ? { items: [row(5, 'published')], nextCursor: null, summary }
        : { items: all, nextCursor: 'c2', summary },
    });
  });
  await page.goto(`${base}admin`);
  await page.getByRole('button', { name: 'Charger plus' }).click();
  await expect(page.getByRole('row')).toHaveCount(6);
  await expect(page.getByRole('button', { name: 'Charger plus' })).toHaveCount(0);
});

test('first launch: no indicators, one call to action', { tag: '@local' }, async ({ page }) => {
  await mockApi(page, (route) =>
    route.fulfill({
      json: {
        items: [],
        nextCursor: null,
        summary: { learners: 0, active7d: 0, avgCompletion: null, avgScore: null },
      },
    }),
  );
  await page.goto(`${base}admin`);
  await expect(page.getByText("Aucune formation pour l'instant")).toBeVisible();
  await expect(page.getByText('Actifs sur 7 jours')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Nouvelle formation' })).toHaveCount(1);
  await page.getByRole('button', { name: 'Nouvelle formation' }).click();
  await expect(page.getByRole('dialog', { name: 'Nouvelle formation' })).toBeVisible();
});

test('an empty tab says so', { tag: '@local' }, async ({ page }) => {
  await mockApi(page, (route) => route.fulfill({ json: { items: [], nextCursor: null, summary } }));
  await page.goto(`${base}admin?status=archived`);
  await expect(page.getByText('Aucune formation archivée.')).toBeVisible();
});

test('error state retries, loading state shows skeletons', { tag: '@local' }, async ({ page }) => {
  let broken = true;
  await mockApi(page, (route) =>
    broken ? route.fulfill(problem(500, 'internal_error')) : byStatus(route),
  );
  await page.goto(`${base}admin`);
  await expect(page.getByRole('alert')).toContainText('Impossible de charger les formations.');
  broken = false;
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(page.getByRole('table')).toBeVisible();

  const slow = await page.context().newPage();
  await slow.route('**/v1/me', (route) => route.fulfill({ json: admin }));
  await slow.route('**/admin/v1/courses*', () => undefined);
  await slow.goto(`${base}admin`);
  await expect(slow.getByRole('status', { name: 'Chargement' })).toBeVisible();
});

test(
  'new course: button active with a title, creates and opens the builder',
  { tag: '@local' },
  async ({ page }) => {
    const bodies: unknown[] = [];
    await mockApi(page, byStatus);
    await page.route('**/admin/v1/courses', (route) => {
      if (route.request().method() !== 'POST') return byStatus(route);
      bodies.push(route.request().postDataJSON());
      return route.fulfill({ status: 201, json: { id: 'new-1', title: 'Introduction à SQL' } });
    });
    await page.goto(`${base}admin`);
    await page.getByRole('button', { name: 'Nouvelle formation' }).click();
    const dialog = page.getByRole('dialog', { name: 'Nouvelle formation' });
    const submit = dialog.getByRole('button', { name: "Créer et ouvrir l'éditeur" });
    await expect(dialog.getByLabel('Titre')).toBeFocused();
    await expect(submit).toBeDisabled();
    await dialog.getByLabel('Titre').fill('Introduction à SQL');
    await expect(dialog.getByText('18 / 120')).toBeVisible();
    await expect(submit).toBeEnabled();
    await dialog.getByLabel('Titre').press('Enter');
    await expect(page).toHaveURL(/\/admin\/courses\/new-1$/);
    expect(bodies).toEqual([{ title: 'Introduction à SQL', description: 'Introduction à SQL' }]);
  },
);

test(
  'new course: double click sends one request, Escape closes, errors are mapped',
  { tag: '@local' },
  async ({ page }) => {
    let posts = 0;
    await mockApi(page, byStatus);
    await page.route('**/admin/v1/courses', async (route) => {
      if (route.request().method() !== 'POST') return byStatus(route);
      posts++;
      await new Promise((resolve) => setTimeout(resolve, 300));
      return route.fulfill(
        problem(422, 'validation_failed', {
          errors: [{ path: 'body.title', message: 'Titre trop long.' }],
        }),
      );
    });
    await page.goto(`${base}admin`);
    await page.getByRole('button', { name: 'Nouvelle formation' }).click();
    const dialog = page.getByRole('dialog', { name: 'Nouvelle formation' });
    await dialog.getByLabel('Titre').fill('Un titre');
    const submit = dialog.getByRole('button', { name: "Créer et ouvrir l'éditeur" });
    await submit.dblclick();
    await expect(dialog.getByText('Titre trop long.')).toBeVisible();
    expect(posts).toBe(1);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(`${base}admin`);

    await page.getByRole('button', { name: 'Nouvelle formation' }).click();
    await expect(page.getByLabel('Titre')).toHaveValue('');
  },
);

for (const viewport of viewports) {
  test(`screenshots ${viewport.name}`, { tag: '@local' }, async ({ page }) => {
    await page.setViewportSize(viewport);
    await mockApi(page, byStatus);
    await page.goto(`${base}admin`);
    await expect(page.getByRole('table')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      viewport.width,
    );
    await page.screenshot({
      path: `${shots}/27-admin-home-${viewport.name}.png`,
      fullPage: true,
      animations: 'disabled',
    });
    await page.getByRole('button', { name: 'Nouvelle formation' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.screenshot({
      path: `${shots}/27-new-course-${viewport.name}.png`,
      animations: 'disabled',
    });
  });
}
