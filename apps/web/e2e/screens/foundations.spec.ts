import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const shots = path.resolve(webRoot, '../../docs/for-ai/design/screens');

let server: ViteDevServer;
let base: string;

test.beforeAll(async () => {
  server = await createServer({ root: webRoot, logLevel: 'error', server: { port: 5190 } });
  await server.listen();
  base = server.resolvedUrls?.local[0] ?? 'http://localhost:5190/';
});
test.afterAll(async () => server.close());

const viewports = [
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'mobile', width: 375, height: 812 },
] as const;

const horizontalOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const viewport of viewports) {
  for (const dir of ['ltr', 'rtl'] as const) {
    test(
      `primitives render in ${dir} at ${viewport.width} px`,
      { tag: '@local' },
      async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.goto(`${base}e2e/screens/foundations.html?dir=${dir}`);
        await expect(page.getByRole('heading', { name: 'Fondations' })).toBeVisible();
        const region = page.getByRole('region', { name: 'Notifications' });
        await expect(region.getByRole('status')).toHaveCount(5);

        expect(await horizontalOverflow(page)).toBe(0);
        // Toasts sit at the inline end: right in LTR, left in RTL.
        const box = await region.boundingBox();
        const gap = 16;
        if (dir === 'rtl') expect(box?.x).toBe(gap);
        else expect((box?.x ?? 0) + (box?.width ?? 0)).toBe(viewport.width - gap);

        const suffix = `${viewport.name}${dir === 'rtl' ? '-rtl' : ''}`;
        await page.screenshot({ path: `${shots}/19-foundations-${suffix}.png`, fullPage: true });
        await page.getByRole('button', { name: 'Confirmation' }).click();
        await expect(page.getByRole('alertdialog')).toBeVisible();
        await page.screenshot({ path: `${shots}/19-dialog-${suffix}.png` });
        await page.keyboard.press('Escape');
        await page.getByRole('button', { name: 'Tiroir' }).click();
        await expect(
          page.getByRole('dialog', { name: 'Paramètres de la formation' }),
        ).toBeVisible();
        await page.screenshot({ path: `${shots}/19-drawer-${suffix}.png` });
      },
    );
  }
}

const users = {
  learner: {
    id: '0190f3a0-0000-7000-8000-000000000001',
    name: 'Sara Amrani',
    email: 'sara@example.test',
    role: 'learner',
  },
  admin: {
    id: '0190f3a0-0000-7000-8000-000000000002',
    name: 'Amel Haddad',
    email: 'amel@example.test',
    role: 'admin',
  },
} as const;

for (const viewport of viewports) {
  for (const [role, me] of Object.entries(users)) {
    test(`${role} layout at ${viewport.width} px`, { tag: '@local' }, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.route('**/v1/me', (route) => route.fulfill({ json: me }));
      await page.goto(role === 'admin' ? `${base}admin` : base);
      const menuName =
        viewport.name === 'mobile' ? 'Menu' : role === 'admin' ? 'Se déconnecter' : 'Mon compte';
      const menu = page.getByRole('button', { name: menuName });
      await expect(menu).toBeVisible();
      expect(await horizontalOverflow(page)).toBe(0);
      // The logo is the way home from any page of the area.
      const logo = page.getByRole('link', { name: /Académie/ }).locator('visible=true');
      await expect(logo).toHaveAttribute('href', role === 'admin' ? '/admin' : '/');
      await page.screenshot({ path: `${shots}/19-layout-${role}-${viewport.name}.png` });
      if (role === 'admin' && viewport.name === 'desktop') return;
      await menu.click();
      await expect(page.getByRole(viewport.name === 'mobile' ? 'dialog' : 'menu')).toBeVisible();
      await page.screenshot({ path: `${shots}/19-layout-${role}-${viewport.name}-menu.png` });
    });
  }
}
