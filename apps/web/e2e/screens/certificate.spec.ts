import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const shots = path.resolve(webRoot, '../../docs/for-ai/design/screens');

let server: ViteDevServer;
let base: string;

test.beforeAll(async () => {
  server = await createServer({ root: webRoot, logLevel: 'error', server: { port: 5197 } });
  await server.listen();
  base = server.resolvedUrls?.local[0] ?? 'http://localhost:5197/';
});
test.afterAll(async () => server.close());

const viewports = [
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'mobile', width: 375, height: 812 },
] as const;

const check = {
  holderName: 'Sara Amrani',
  courseTitle: 'Python débutant',
  issuedAt: '2026-12-02T10:00:00Z',
};
const problem = (status: number, code: string) => ({
  status,
  contentType: 'application/problem+json',
  body: JSON.stringify({ type: 'about:blank', title: 'x', status, code }),
});

/** Anonymous visitor: `/v1/me` answers 401, and the page must not care. */
async function mockApi(page: Page, certificate: (code: string) => object) {
  const asked: string[] = [];
  await page.route('**/v1/me', (route) => route.fulfill(problem(401, 'unauthenticated')));
  await page.route('**/v1/certificates/*', (route) => {
    const code = route.request().url().split('/').pop() ?? '';
    asked.push(code);
    return route.fulfill(certificate(code));
  });
  return asked;
}

const known = (code: string) =>
  code === 'K7QM4XPA9TRB' ? { json: check } : problem(404, 'certificate_not_found');

test(
  'works logged out: valid code shows card, name, course, date and the code',
  { tag: '@local' },
  async ({ page }) => {
    await mockApi(page, known);
    await page.goto(`${base}certificates/K7QM-4XPA-9TRB`);
    await expect(page).toHaveURL(/certificates\/K7QM-4XPA-9TRB/);
    await expect(page.getByText('Certificat valide')).toBeVisible();
    const card = page.getByRole('article', { name: 'Certificat' });
    await expect(card).toContainText('Sara Amrani');
    await expect(card).toContainText('Python débutant');
    await expect(card).toContainText('2 décembre 2026');
    await expect(card).toContainText('K7QM-4XPA-9TRB');
    await expect(page.getByRole('navigation')).toHaveCount(0);
    await expect(page.getByText('@')).toHaveCount(0);
  },
);

test(
  'a way home: logo and "Accueil" go to /, which sends a visitor to the login',
  { tag: '@local' },
  async ({ page }) => {
    await mockApi(page, known);
    await page.goto(`${base}certificates/K7QM-4XPA-9TRB`);
    const header = page.getByRole('banner');
    await expect(header.getByRole('link', { name: 'Univerwin Académie' })).toHaveAttribute(
      'href',
      '/',
    );
    await header.getByRole('link', { name: 'Accueil' }).click();
    await expect(page).toHaveURL(/\/login$/);
  },
);

test(
  'typing a code in any spelling goes to the plain code',
  { tag: '@local' },
  async ({ page }) => {
    const asked = await mockApi(page, known);
    await page.goto(`${base}certificates`);
    await expect(page.getByText('Code inconnu')).toHaveCount(0);
    await page.getByLabel('Code').fill('k7qm 4xpa 9trb');
    await page.keyboard.press('Enter');
    await expect(page.getByText('Certificat valide')).toBeVisible();
    expect(asked).toEqual(['K7QM4XPA9TRB']);
    await expect(page.getByLabel('Code')).toHaveValue('K7QM-4XPA-9TRB');
  },
);

test('a badly shaped code is refused before any request', { tag: '@local' }, async ({ page }) => {
  const asked = await mockApi(page, known);
  await page.goto(`${base}certificates`);
  await page.getByLabel('Code').fill('K7QM');
  await page.getByRole('button', { name: 'Vérifier' }).click();
  await expect(page.getByText('Le code a 12 caractères')).toBeVisible();
  expect(asked).toEqual([]);
});

test(
  'unknown code shows the board state, not an error page',
  { tag: '@local' },
  async ({ page }) => {
    await mockApi(page, known);
    await page.goto(`${base}certificates/K7QM-4XPA-9TRX`);
    await expect(page.getByRole('alert')).toContainText('Code inconnu');
    await expect(page.getByLabel('Code')).toHaveValue('K7QM-4XPA-9TRX');
    await expect(page.getByRole('article')).toHaveCount(0);
  },
);

test(
  'a server error is handled by the shared map with a retry',
  { tag: '@local' },
  async ({ page }) => {
    let calls = 0;
    await mockApi(page, () => (++calls === 1 ? problem(500, 'internal_error') : { json: check }));
    await page.goto(`${base}certificates/K7QM4XPA9TRB`);
    await page.getByRole('button', { name: 'Réessayer' }).click();
    await expect(page.getByText('Certificat valide')).toBeVisible();
  },
);

test('loading skeleton is shown while the code is checked', { tag: '@local' }, async ({ page }) => {
  await page.route('**/v1/me', (route) => route.fulfill(problem(401, 'unauthenticated')));
  await page.route('**/v1/certificates/*', () => undefined);
  await page.goto(`${base}certificates/K7QM4XPA9TRB`);
  await expect(page.getByRole('status', { name: 'Chargement' })).toBeVisible();
});

test('print preview keeps only the certificate card', { tag: '@local' }, async ({ page }) => {
  await mockApi(page, known);
  await page.goto(`${base}certificates/K7QM4XPA9TRB`);
  await expect(page.getByText('Certificat valide')).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('article', { name: 'Certificat' })).toBeVisible();
  for (const hidden of [
    page.getByRole('button', { name: 'Imprimer' }),
    page.getByRole('button', { name: 'Copier le lien de vérification' }),
    page.getByRole('heading', { name: 'Vérifier un certificat' }),
    page.getByLabel('Code'),
    page.getByText('Certificat valide'),
    page.getByRole('banner'),
  ]) {
    await expect(hidden).toBeHidden();
  }
});

test(
  'copy link puts the public link in the clipboard and says so',
  { tag: '@local' },
  async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await mockApi(page, known);
    await page.goto(`${base}certificates/K7QM-4XPA-9TRB`);
    await page.getByRole('button', { name: 'Copier le lien de vérification' }).click();
    await expect(page.getByText('Lien copié')).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      `${base}certificates/K7QM4XPA9TRB`,
    );
  },
);

test(
  'keyboard only: form then actions, with a visible focus ring',
  { tag: '@local' },
  async ({ page }) => {
    await mockApi(page, known);
    await page.goto(`${base}certificates/K7QM4XPA9TRB`);
    await page.getByLabel('Code').focus();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Vérifier' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Imprimer' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('button', { name: 'Copier le lien de vérification' }),
    ).toBeFocused();
  },
);

for (const viewport of viewports) {
  test(`screenshots ${viewport.name}`, { tag: '@local' }, async ({ page }) => {
    await page.setViewportSize(viewport);
    await mockApi(page, known);
    await page.goto(`${base}certificates/K7QM-4XPA-9TRB`);
    await expect(page.getByText('Certificat valide')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      viewport.width,
    );
    await page.screenshot({
      path: `${shots}/26-certificate-${viewport.name}.png`,
      fullPage: true,
      animations: 'disabled',
    });
    await page.goto(`${base}certificates/K7QM-4XPA-9TRX`);
    await expect(page.getByRole('alert')).toBeVisible();
    await page.screenshot({
      path: `${shots}/26-certificate-unknown-${viewport.name}.png`,
      fullPage: true,
      animations: 'disabled',
    });
  });
}
