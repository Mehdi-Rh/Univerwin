import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const shots = path.resolve(webRoot, '../../docs/for-ai/design/screens');

let server: ViteDevServer;
let base: string;

test.beforeAll(async () => {
  server = await createServer({ root: webRoot, logLevel: 'error', server: { port: 5194 } });
  await server.listen();
  base = server.resolvedUrls?.local[0] ?? 'http://localhost:5194/';
});
test.afterAll(async () => server.close());

const viewports = [
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'mobile', width: 375, height: 812 },
] as const;

const learner = { id: 'l', name: 'Sara Benali', email: 'sara@univerwin.dz', role: 'learner' };
const courseId = '00000000-0000-4000-8000-000000000001';

const video = (id: string, title: string, extra = {}) => ({
  id,
  title,
  durationSeconds: 400,
  lastPosition: 0,
  creditedSeconds: 0,
  completed: false,
  ...extra,
});
const quiz = (id: string, extra = {}) => ({
  id,
  title: 'Quiz',
  placement: 'chapter_end',
  videoId: null,
  atSecond: null,
  required: true,
  passScore: 70,
  bestScore: null,
  passed: false,
  locked: false,
  ...extra,
});

const chapters = (done: boolean) => [
  {
    id: 'ch1',
    title: 'Introduction',
    videos: [
      video('v1', 'Installer Python', { completed: true, creditedSeconds: 400 }),
      video('v2', 'Premier programme', { completed: true, creditedSeconds: 400 }),
    ],
    quizzes: [quiz('q1', { passed: true, bestScore: 100 })],
  },
  {
    id: 'ch2',
    title: 'Les boucles',
    videos: [
      video('v3', 'La boucle for', { completed: true, creditedSeconds: 400 }),
      video('v4', 'La boucle while', done ? { completed: true } : { creditedSeconds: 250 }),
    ],
    quizzes: [
      quiz('q2', {
        placement: 'in_video',
        videoId: 'v3',
        atSecond: 200,
        required: false,
        passed: true,
        bestScore: 100,
      }),
      quiz('q3', { placement: 'in_video', videoId: 'v4', atSecond: 250 }),
      quiz('q4', { locked: !done }),
    ],
  },
];

const outline = (extra = {}) => ({
  id: courseId,
  title: 'Python débutant',
  description: 'Variables, conditions et boucles, avec un quiz à la fin de chaque chapitre.',
  coverUrl: null,
  status: 'published',
  enrolled: true,
  progressPercent: 62,
  nextAction: {
    kind: 'video',
    chapterId: 'ch2',
    videoId: 'v4',
    title: 'La boucle while',
    resumeAt: 242,
  },
  remainingVideos: 3,
  remainingRequiredQuizzes: 2,
  completed: false,
  certificateCode: null,
  chapters: chapters(false),
  ...extra,
});

const notEnrolled = outline({
  enrolled: false,
  progressPercent: 0,
  nextAction: null,
  remainingVideos: 0,
  remainingRequiredQuizzes: 0,
  chapters: [
    {
      id: 'ch1',
      title: 'Introduction',
      videos: [video('v1', 'Installer Python')],
      quizzes: [quiz('q1')],
    },
  ],
});
const completed = outline({
  progressPercent: 100,
  nextAction: null,
  remainingVideos: 0,
  remainingRequiredQuizzes: 0,
  completed: true,
  certificateCode: 'ABCD2345EFGH',
  chapters: chapters(true),
});
const archived = outline({ status: 'archived' });

const problem = (status: number, code: string) => ({
  status,
  contentType: 'application/problem+json',
  body: JSON.stringify({ type: 'about:blank', title: 'x', status, code }),
});

async function mockApi(page: Page, body: unknown) {
  await page.route('**/v1/me', (route) => route.fulfill({ json: learner }));
  await page.route(`**/v1/courses/${courseId}`, (route) => route.fulfill({ json: body }));
}

test(
  'not enrolled: one click enrols and opens the first video (L2)',
  { tag: '@local' },
  async ({ page }) => {
    let enrolled = 0;
    await mockApi(page, notEnrolled);
    await page.route(`**/v1/courses/${courseId}/enrollment`, (route) => {
      enrolled += 1;
      return route.fulfill({ json: { courseId, enrolledAt: '2026-12-09T10:00:00Z' } });
    });
    await page.goto(`${base}courses/${courseId}`);
    await expect(page.getByText('1 chapitre · 1 vidéo · 1 quiz (1 requis) · 7 min')).toBeVisible();
    await page.getByRole('button', { name: "S'inscrire et commencer" }).click();
    await expect(page).toHaveURL(`${base}courses/${courseId}/videos/v1`);
    expect(enrolled).toBe(1);
  },
);

test(
  'in progress: continue link, what is left, outline states',
  { tag: '@local' },
  async ({ page }) => {
    await mockApi(page, outline());
    await page.goto(`${base}courses/${courseId}`);
    await expect(page.getByText('3 vidéos et 2 quiz requis')).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Continuer : La boucle while à 4:02' }),
    ).toHaveAttribute('href', `/courses/${courseId}/videos/v4?t=242`);
    await expect(page.getByText('2 / 2 vidéos · terminé')).toBeVisible();
    await expect(
      page.getByText('Terminez « La boucle while » pour débloquer ce quiz.'),
    ).toBeVisible();
    await expect(page.locator('a[aria-current="step"]')).toContainText('En cours · 62 % vu');
    await expect(page.getByText('Quiz dans la vidéo · à 3:20')).toBeVisible();
    await expect(page.getByText('facultatif · 100 %')).toBeVisible();
  },
);

test(
  'completed: completion card with the certificate link, then waits for the job',
  { tag: '@local' },
  async ({ page }) => {
    await mockApi(page, completed);
    await page.goto(`${base}courses/${courseId}`);
    await expect(page.getByText('Formation terminée', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Voir mon certificat' })).toHaveAttribute(
      'href',
      '/certificates/ABCD2345EFGH',
    );

    await page.unroute(`**/v1/courses/${courseId}`);
    let calls = 0;
    await page.route(`**/v1/courses/${courseId}`, (route) => {
      calls += 1;
      return route.fulfill({
        json: calls >= 2 ? completed : { ...completed, certificateCode: null },
      });
    });
    await page.goto(`${base}courses/${courseId}`);
    await expect(page.getByText('Certificat en préparation…')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Voir mon certificat' })).toBeVisible({
      timeout: 15_000,
    });
  },
);

test(
  'archived and enrolled: banner, still can continue (L5)',
  { tag: '@local' },
  async ({ page }) => {
    await mockApi(page, archived);
    await page.goto(`${base}courses/${courseId}`);
    await expect(page.getByRole('status').filter({ hasText: 'Formation archivée' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Continuer : La boucle while/ })).toBeVisible();
  },
);

test(
  'unknown or draft course: friendly 404 with a link to the catalogue',
  { tag: '@local' },
  async ({ page }) => {
    await page.route('**/v1/me', (route) => route.fulfill({ json: learner }));
    await page.route(`**/v1/courses/${courseId}`, (route) =>
      route.fulfill(problem(404, 'course_not_found')),
    );
    await page.goto(`${base}courses/${courseId}`);
    await expect(page.getByRole('alert')).toContainText('Formation introuvable');
    await page.getByRole('link', { name: 'Voir le catalogue' }).click();
    await expect(page).toHaveURL(`${base}catalogue`);
  },
);

test(
  'enrol failure shows the course_not_published message',
  { tag: '@local' },
  async ({ page }) => {
    await mockApi(page, notEnrolled);
    await page.route(`**/v1/courses/${courseId}/enrollment`, (route) =>
      route.fulfill(problem(409, 'course_not_published')),
    );
    await page.goto(`${base}courses/${courseId}`);
    await page.getByRole('button', { name: "S'inscrire et commencer" }).click();
    await expect(page.getByText('Formation indisponible')).toBeVisible();
    await expect(page).toHaveURL(`${base}courses/${courseId}`);
  },
);

for (const viewport of viewports) {
  test(`course screenshots at ${viewport.width} px`, { tag: '@local' }, async ({ page }) => {
    await page.setViewportSize(viewport);
    for (const [name, body] of [
      ['progress', outline()],
      ['new', notEnrolled],
      ['completed', completed],
      ['archived', archived],
    ] as const) {
      await page.unroute(`**/v1/courses/${courseId}`).catch(() => undefined);
      await mockApi(page, body);
      await page.goto(`${base}courses/${courseId}`);
      await expect(page.getByRole('heading', { name: 'Python débutant' })).toBeVisible();
      await page.screenshot({
        path: `${shots}/23-course-${name}-${viewport.name}.png`,
        fullPage: true,
      });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
      ).toBe(0);
    }
  });

  test(`course loading at ${viewport.width} px`, { tag: '@local' }, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.route('**/v1/me', (route) => route.fulfill({ json: learner }));
    await page.route(`**/v1/courses/${courseId}`, () => undefined);
    await page.goto(`${base}courses/${courseId}`);
    await expect(page.getByRole('status', { name: 'Chargement' })).toBeVisible();
    await page.screenshot({ path: `${shots}/23-course-loading-${viewport.name}.png` });
  });
}
