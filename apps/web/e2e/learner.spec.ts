import AxeBuilder from '@axe-core/playwright';
import { execFileSync } from 'node:child_process';
import { expect, test, type Locator, type Page } from '@playwright/test';

// Own project name and ports: the journey needs a fresh seed and must not touch a running dev stack.
const project = 'univerwin-e2e';
const webOrigin = 'http://localhost:18280';
const env = {
  ...process.env,
  WEB_PORT: '18280',
  MINIO_PORT: '19280',
  MINIO_CONSOLE_PORT: '19281',
  WEB_ORIGIN: webOrigin,
  S3_PUBLIC_ENDPOINT: 'http://localhost:19280',
};

const compose = (...args: string[]) =>
  execFileSync('docker', ['compose', '-p', project, ...args], { env, stdio: 'ignore' });

// Seed story (task 33): Lina is not enrolled in this course; its first video has a required quiz at 0:25.
const learner = { email: 'lina@univerwin.dz', password: 'lina-demo' };
const course = 'Sécurité des données';
const quizSecond = 25;

test.use({ baseURL: webOrigin });

test.beforeAll(() => {
  test.setTimeout(600_000);
  compose('down', '--volumes');
  compose('up', '--build', '--wait');
});

test.afterAll(() => {
  test.setTimeout(120_000);
  compose('down', '--volumes');
});

/** Keyboard only: Tab until the target has focus (fails if it is not in the tab order). */
async function tabTo(page: Page, target: Locator) {
  await expect(async () => {
    await page.keyboard.press('Tab');
    await expect(target).toBeFocused({ timeout: 200 });
  }).toPass({ timeout: 5000 });
}

/** R-ED-06: serious and critical axe violations inside the selector. */
const seriousViolations = async (page: Page, selector: string) => {
  const { violations } = await new AxeBuilder({ page }).include(selector).analyze();
  return violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => violation.id);
};

const progress = (page: Page, percent: number) =>
  page.getByLabel(`Progression ${percent} %`, { exact: true });

test(
  'a learner enrols, watches to the quiz, answers it by keyboard, and progress is kept after reload (axe clean)',
  { tag: '@critical' },
  async ({ page }) => {
    test.setTimeout(120_000);
    const slider = page.getByRole('slider', { name: 'Position' });

    await test.step('log in, open the course, enrol', async () => {
      await page.goto('/login');
      await page.getByLabel('E-mail').fill(learner.email);
      await page.getByLabel('Mot de passe', { exact: true }).fill(learner.password);
      await page.getByRole('button', { name: 'Se connecter' }).click();
      await expect(page).not.toHaveURL(/\/login/);
      await page.goto('/catalogue');
      await page.getByRole('link', { name: course }).click();
      await page.getByRole('button', { name: "S'inscrire et commencer" }).click();
      await expect(page).toHaveURL(/\/courses\/[^/]+\/videos\/[^/]+/);
      await expect(progress(page, 0)).toBeVisible();
      expect(await seriousViolations(page, 'body')).toEqual([]);
    });

    await test.step('play at 2× until the player stops at the quiz', async () => {
      await page.getByRole('button', { name: 'Vitesse' }).click();
      await page.getByRole('option', { name: '2×' }).click();
      await page.getByRole('button', { name: 'Lecture' }).click();
      await expect(page.getByRole('dialog')).toBeVisible({ timeout: 30_000 });
      await expect(slider).toHaveAttribute('aria-valuenow', String(quizSecond));
      expect(await seriousViolations(page, '[role="dialog"]')).toEqual([]);
    });

    await test.step('answer with Tab, Space and Enter; feedback; focus back on the player', async () => {
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('heading').first()).toBeFocused();
      await tabTo(page, dialog.getByRole('checkbox', { name: 'Non' }));
      await page.keyboard.press('Space');
      await tabTo(page, dialog.getByRole('button', { name: 'Valider' }));
      await page.keyboard.press('Enter');
      await expect(dialog.getByRole('heading', { name: 'Réussi · 100 %' })).toBeFocused();
      expect(await seriousViolations(page, '[role="dialog"]')).toEqual([]);
      await tabTo(page, dialog.getByRole('button', { name: 'Continuer la vidéo' }));
      await page.keyboard.press('Enter');
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page.getByRole('button', { name: /^(Lecture|Pause)$/ })).toBeFocused();
    });

    await test.step('play past the quiz, pause, reload: position, credit and course % are kept', async () => {
      await expect
        .poll(async () => Number(await slider.getAttribute('aria-valuenow')), { timeout: 15_000 })
        .toBeGreaterThanOrEqual(quizSecond + 3);
      // The pause sends a progress report; wait for it before reloading.
      const report = page.waitForResponse((res) => res.url().endsWith('/progress') && res.ok());
      await page.getByRole('button', { name: 'Pause' }).click();
      await report;
      const paused = Number(await slider.getAttribute('aria-valuenow'));

      await page.reload();
      await expect(progress(page, 25)).toBeVisible();
      await expect
        .poll(async () => Number(await slider.getAttribute('aria-valuenow')))
        .toBeGreaterThanOrEqual(paused - 1);
      expect(Number(await slider.getAttribute('aria-valuemax'))).toBeGreaterThanOrEqual(quizSecond);

      await page.goto(page.url().replace(/\/videos\/.*$/, ''));
      await expect(page.getByRole('heading', { name: course })).toBeVisible();
      await expect(progress(page, 25)).toBeVisible();
    });
  },
);
