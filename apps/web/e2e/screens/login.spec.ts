import { expect, test, type Page, type Route } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const shots = path.resolve(webRoot, '../../docs/for-ai/design/screens');

let server: ViteDevServer;
let base: string;

test.beforeAll(async () => {
  server = await createServer({ root: webRoot, logLevel: 'error', server: { port: 5191 } });
  await server.listen();
  base = server.resolvedUrls?.local[0] ?? 'http://localhost:5191/';
});
test.afterAll(async () => server.close());

const viewports = [
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'mobile', width: 375, height: 812 },
] as const;

const admin = { id: 'a', name: 'Admin', email: 'admin@univerwin.dz', role: 'admin' };
const learner = { id: 'l', name: 'Sara', email: 'sara@univerwin.dz', role: 'learner' };

type Reply = NonNullable<Parameters<Route['fulfill']>[0]>;

const problem = (status: number, code: string, extra = {}): Reply => ({
  status,
  contentType: 'application/problem+json',
  body: JSON.stringify({ type: 'about:blank', title: 'x', status, code, ...extra }),
});

/** `/v1/me` answers 401 until login succeeds, like the real API. */
async function mockApi(page: Page, login: (body: { email: string }) => Reply) {
  let me: object | null = null;
  await page.route('**/v1/me', (route) =>
    route.fulfill(me ? { json: me } : problem(401, 'unauthenticated')),
  );
  await page.route('**/v1/auth/login', (route) => {
    const reply = login(route.request().postDataJSON() as { email: string });
    if (reply.json) me = reply.json as object;
    return route.fulfill(reply);
  });
  await page.route('**/v1/me/courses**', (route) =>
    route.fulfill({ json: { items: [], nextCursor: null } }),
  );
}

const fill = async (page: Page, email: string, password: string) => {
  await page.getByLabel('E-mail', { exact: true }).fill(email);
  await page.getByLabel('Mot de passe', { exact: true }).fill(password);
};

test('admin lands on /admin, learner on /, Enter submits', { tag: '@local' }, async ({ page }) => {
  await mockApi(page, ({ email }) => ({ json: email.startsWith('admin') ? admin : learner }));
  await page.goto(`${base}login`);
  await expect(page.getByLabel('E-mail', { exact: true })).toBeFocused();
  await fill(page, 'admin@univerwin.dz', 'secret');
  await page.getByLabel('Mot de passe', { exact: true }).press('Enter');
  await expect(page).toHaveURL(`${base}admin`);

  await page.context().clearCookies();
  const other = await page.context().newPage();
  await mockApi(other, () => ({ json: learner }));
  await other.goto(`${base}login`);
  await fill(other, 'sara@univerwin.dz', 'secret');
  await other.getByRole('button', { name: 'Se connecter' }).click();
  await expect(other).toHaveURL(base);
});

test(
  'next brings the user back and shows the expired notice',
  { tag: '@local' },
  async ({ page }) => {
    await mockApi(page, () => ({ json: learner }));
    await page.goto(`${base}login?next=%2Fcatalogue`);
    await expect(page.getByRole('status').filter({ hasText: 'Session expirée' })).toBeVisible();
    await fill(page, 'sara@univerwin.dz', 'secret');
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page).toHaveURL(`${base}catalogue`);
  },
);

test('wrong password and too many attempts', { tag: '@local' }, async ({ page }) => {
  let attempts = 0;
  await mockApi(page, () =>
    ++attempts < 2 ? problem(401, 'invalid_credentials') : problem(429, 'too_many_login_attempts'),
  );
  await page.goto(`${base}login`);
  await fill(page, 'sara@univerwin.dz', 'wrong');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('alert')).toHaveText('E-mail ou mot de passe incorrect.');
  await expect(page.getByLabel('E-mail', { exact: true })).toHaveValue('sara@univerwin.dz');
  await expect(page.getByLabel('Mot de passe', { exact: true })).toHaveValue('');
  await expect(page.getByLabel('Mot de passe', { exact: true })).toBeFocused();

  await page.getByLabel('Mot de passe', { exact: true }).fill('wrong');
  await page.getByLabel('Mot de passe', { exact: true }).press('Enter');
  await expect(page.getByRole('alert')).toContainText('réessayez dans 15 minutes');
  await expect(page.getByRole('button', { name: 'Se connecter' })).toBeDisabled();
});

test('field errors move focus to the first one', { tag: '@local' }, async ({ page }) => {
  await mockApi(page, () =>
    problem(422, 'validation_failed', {
      errors: [{ path: 'body.password', message: 'Mot de passe trop court' }],
    }),
  );
  await page.goto(`${base}login`);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByText('Adresse e-mail invalide.')).toBeVisible();
  await expect(page.getByLabel('E-mail', { exact: true })).toBeFocused();

  await fill(page, 'sara@univerwin.dz', 'x');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByText('Mot de passe trop court')).toBeVisible();
  await expect(page.getByLabel('Mot de passe', { exact: true })).toBeFocused();
});

for (const viewport of viewports) {
  test(`login screenshots at ${viewport.width} px`, { tag: '@local' }, async ({ page }) => {
    await page.setViewportSize(viewport);
    await mockApi(page, () => problem(401, 'invalid_credentials'));
    await page.goto(`${base}login`);
    await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible();
    await page.screenshot({ path: `${shots}/20-login-${viewport.name}.png` });
    await fill(page, 'sara@univerwin.dz', 'wrong');
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await page.screenshot({ path: `${shots}/20-login-error-${viewport.name}.png` });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBe(0);
  });
}
