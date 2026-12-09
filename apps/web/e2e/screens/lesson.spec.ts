import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const shots = path.resolve(webRoot, '../../docs/screens');
const clip = readFileSync(path.resolve(webRoot, '../../seed/media/clip-45s.mp4'));

/** Like MinIO: answers range requests with 206, so the video can seek. */
function clipResponse(range: string | undefined) {
  const [, from = '0', to = ''] = /bytes=(\d*)-(\d*)/.exec(range ?? '') ?? [];
  const start = Number(from);
  const end = to === '' ? clip.length - 1 : Number(to);
  return {
    status: range ? 206 : 200,
    contentType: 'video/mp4',
    headers: {
      'accept-ranges': 'bytes',
      ...(range ? { 'content-range': `bytes ${start}-${end}/${clip.length}` } : {}),
    },
    body: clip.subarray(start, end + 1),
  };
}

let server: ViteDevServer;
let base: string;

test.beforeAll(async () => {
  server = await createServer({ root: webRoot, logLevel: 'error', server: { port: 5195 } });
  await server.listen();
  base = server.resolvedUrls?.local[0] ?? 'http://localhost:5195/';
});
test.afterAll(async () => server.close());

const viewports = [
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'mobile', width: 375, height: 812 },
] as const;

const learner = { id: 'l', name: 'Sara Benali', email: 'sara@univerwin.dz', role: 'learner' };
const courseId = '00000000-0000-4000-8000-000000000001';
const lessonPath = () => `${base}courses/${courseId}/videos/v4`;

const video = (id: string, title: string, extra = {}) => ({
  id,
  title,
  durationSeconds: 45,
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
  locked: true,
  ...extra,
});

const outline = {
  id: courseId,
  title: 'Python débutant',
  description: 'Variables, conditions et boucles.',
  coverUrl: null,
  status: 'published',
  enrolled: true,
  progressPercent: 62,
  nextAction: null,
  remainingVideos: 1,
  remainingRequiredQuizzes: 2,
  completed: false,
  certificateCode: null,
  chapters: [
    {
      id: 'ch2',
      title: 'Les boucles',
      videos: [
        video('v3', 'La boucle for', { completed: true, creditedSeconds: 45 }),
        video('v4', 'La boucle while', { creditedSeconds: 12, lastPosition: 10 }),
      ],
      quizzes: [
        quiz('q2', {
          placement: 'in_video',
          videoId: 'v3',
          atSecond: 20,
          required: false,
          locked: false,
          passed: true,
          bestScore: 100,
        }),
        quiz('q3', { placement: 'in_video', videoId: 'v4', atSecond: 30, locked: false }),
        quiz('q4'),
      ],
    },
    {
      id: 'ch3',
      title: 'Fonctions',
      videos: [video('v5', 'Définir une fonction')],
      quizzes: [],
    },
  ],
};

type Report = { position: number; clientSeq: number };
type Api = { reports: Report[]; offline: boolean; playbackCalls: number };

const playback = (extra = {}) => ({
  videoId: 'v4',
  url: `${base}media/clip.mp4`,
  expiresAt: '2026-12-09T12:00:00Z',
  durationSeconds: 45,
  resumeAt: 10,
  creditedSeconds: 12,
  completed: false,
  quizMarkers: [{ quizId: 'q3', atSecond: 30, submitted: false }],
  ...extra,
});

const problem = (status: number, code: string) => ({
  status,
  contentType: 'application/problem+json',
  body: JSON.stringify({ type: 'about:blank', title: 'x', status, code }),
});

async function mockLesson(page: Page, body: (api: Api) => object = () => playback()) {
  const api: Api = { reports: [], offline: false, playbackCalls: 0 };
  await page.route('**/v1/me', (route) => route.fulfill({ json: learner }));
  await page.route(`**/v1/courses/${courseId}`, (route) => route.fulfill({ json: outline }));
  await page.route('**/media/*.mp4', (route) =>
    route.fulfill(clipResponse(route.request().headers().range)),
  );
  await page.route('**/v1/videos/v4/playback', (route) => {
    api.playbackCalls += 1;
    return route.fulfill({ json: body(api) });
  });
  await page.route('**/v1/videos/v4/progress', (route) => {
    if (api.offline) return route.abort('internetdisconnected');
    const report = route.request().postDataJSON() as Report;
    api.reports.push(report);
    return route.fulfill({
      json: {
        lastPosition: report.position,
        creditedSeconds: Math.max(12, report.position),
        completed: false,
      },
    });
  });
  return api;
}

const media = (page: Page) =>
  page.locator('video').evaluate((element: HTMLVideoElement) => ({
    time: element.currentTime,
    paused: element.paused,
    ready: element.readyState,
  }));

async function openLesson(page: Page) {
  await page.goto(lessonPath());
  await expect.poll(async () => (await media(page)).ready).toBeGreaterThanOrEqual(1);
}

const isOrdered = (reports: Report[]) =>
  reports.every((report, i) => i === 0 || report.clientSeq > (reports[i - 1]?.clientSeq ?? 0));

test(
  'keyboard: space toggles play, arrows move 5 s inside the reachable zone',
  { tag: '@local' },
  async ({ page }) => {
    await mockLesson(page);
    await openLesson(page);
    await expect(page.getByText('Reprise à 0:10')).toBeVisible();
    const slider = page.getByRole('slider', { name: 'Position' });
    await expect(slider).toHaveAttribute('aria-valuemax', '12');
    await slider.focus();

    await page.keyboard.press(' ');
    await expect.poll(async () => (await media(page)).paused).toBe(false);
    await page.keyboard.press(' ');
    await expect.poll(async () => (await media(page)).paused).toBe(true);

    const { time } = await media(page);
    await page.keyboard.press('ArrowLeft');
    expect((await media(page)).time).toBeCloseTo(time - 5, 1);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    expect((await media(page)).time).toBeCloseTo(12, 1);
    await expect(page.getByText('Avance limitée', { exact: true })).toBeVisible();
  },
);

test(
  'dragging past the limit snaps back and shows the toast',
  { tag: '@local' },
  async ({ page }) => {
    await mockLesson(page);
    await openLesson(page);
    const box = await page.getByRole('slider', { name: 'Position' }).boundingBox();
    if (!box) throw new Error('slider not visible');
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width * 0.1, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.9, y, { steps: 5 });
    await page.mouse.up();
    expect((await media(page)).time).toBeCloseTo(12, 1);
    await expect(
      page.getByText("Vous pouvez avancer jusqu'à 0:12, la partie déjà vue."),
    ).toBeVisible();
  },
);

test(
  'reports go out on start, at ~15 s, on pause and when the tab hides',
  { tag: '@local' },
  async ({ page }) => {
    test.setTimeout(60_000);
    const api = await mockLesson(page);
    await openLesson(page);
    await page.getByRole('button', { name: 'Lecture' }).click();
    await expect.poll(() => api.reports.length).toBe(1);
    expect(api.reports[0]?.position).toBeCloseTo(10, 0);
    const started = Date.now();

    await expect.poll(() => api.reports.length, { timeout: 20_000 }).toBe(2);
    expect(Date.now() - started).toBeGreaterThan(13_000);

    await page.getByRole('button', { name: 'Pause' }).click();
    await expect.poll(() => api.reports.length).toBe(3);

    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new PageTransitionEvent('pagehide'));
    });
    await expect.poll(() => api.reports.length).toBe(5);
    expect(isOrdered(api.reports)).toBe(true);
  },
);

test(
  'pauses at an unsubmitted quiz marker and points to the quiz',
  { tag: '@local' },
  async ({ page }) => {
    await mockLesson(page, () => playback({ resumeAt: 28.5, creditedSeconds: 29 }));
    await openLesson(page);
    await page.getByRole('button', { name: 'Lecture' }).click();
    await expect.poll(async () => (await media(page)).paused, { timeout: 5000 }).toBe(true);
    expect((await media(page)).time).toBeCloseTo(30, 1);
    await expect(page.getByText('Répondez au quiz à 0:30 pour continuer la vidéo.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ouvrir le quiz' })).toBeVisible();
  },
);

test(
  'end card names the next item, reports the end, no autoplay (L7)',
  { tag: '@local' },
  async ({ page }) => {
    const api = await mockLesson(page, () =>
      playback({
        resumeAt: 0,
        creditedSeconds: 45,
        completed: true,
        quizMarkers: [{ quizId: 'q3', atSecond: 30, submitted: true }],
      }),
    );
    await openLesson(page);
    await expect(page.getByText('Vidéo validée · avance libre pour réviser')).toBeVisible();
    const slider = page.getByRole('slider', { name: 'Position' });
    await slider.focus();
    await page.keyboard.press('End');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press(' ');
    const card = page.getByRole('dialog', { name: 'Vidéo terminée' });
    await expect(card).toBeVisible({ timeout: 10_000 });
    await expect(card).toContainText('Suivant : Quiz de fin de chapitre « Les boucles » · requis');
    await expect(card.getByRole('link', { name: 'Suivant' })).toBeFocused();
    await expect(card.getByRole('link', { name: 'Suivant' })).toHaveAttribute(
      'href',
      `/courses/${courseId}/quizzes/q4`,
    );
    await expect.poll(() => api.reports.at(-1)?.position ?? 0).toBeGreaterThan(44);
    expect((await media(page)).paused).toBe(true);
  },
);

test(
  'offline: reports wait, the pill shows, then they flush in order once back online',
  { tag: '@local' },
  async ({ page }) => {
    const api = await mockLesson(page);
    await openLesson(page);
    api.offline = true;
    const play = page.getByRole('button', { name: 'Lecture' });
    const pause = page.getByRole('button', { name: 'Pause' });
    await play.click();
    await expect(page.getByText('Hors ligne, progression en attente')).toBeVisible();
    await pause.click();
    await play.click();
    await pause.click();
    expect(api.reports).toHaveLength(0);

    api.offline = false;
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(page.getByText('Hors ligne, progression en attente')).toBeHidden();
    // Start (baseline) and two pauses, held while offline.
    expect(api.reports).toHaveLength(3);
    expect(isOrdered(api.reports)).toBe(true);
    expect(api.reports[0]?.position).toBeCloseTo(10, 0);
  },
);

test('reload resumes at the last reported position', { tag: '@local' }, async ({ page }) => {
  const api = await mockLesson(page, ({ reports }) =>
    playback({ resumeAt: reports.at(-1)?.position ?? 10 }),
  );
  await openLesson(page);
  await page.getByRole('button', { name: 'Lecture' }).click();
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect.poll(() => api.reports.length).toBe(2);
  const last = api.reports[1]?.position ?? 0;
  expect(last).toBeGreaterThan(10.5);

  await page.reload();
  await expect.poll(async () => (await media(page)).ready).toBeGreaterThanOrEqual(1);
  expect((await media(page)).time).toBeCloseTo(last, 1);
  await expect(page.getByText(`Reprise à 0:${Math.floor(last)}`)).toBeVisible();
});

test('an expired signed URL is replaced by a fresh one', { tag: '@local' }, async ({ page }) => {
  const api = await mockLesson(page, ({ playbackCalls }) =>
    playback({ url: `${base}media/${playbackCalls === 1 ? 'expired' : 'clip'}.mp4` }),
  );
  await page.route('**/media/expired.mp4', (route) => route.fulfill({ status: 403, body: '' }));
  await openLesson(page);
  expect(api.playbackCalls).toBe(2);
  await expect(page.getByText('Vidéo indisponible')).toBeHidden();
});

test('not enrolled: the enrol button opens the lesson', { tag: '@local' }, async ({ page }) => {
  let enrolled = false;
  await mockLesson(page);
  await page.route('**/v1/videos/v4/playback', (route) =>
    enrolled ? route.fallback() : route.fulfill(problem(403, 'not_enrolled')),
  );
  await page.route(`**/v1/courses/${courseId}/enrollment`, (route) => {
    enrolled = true;
    return route.fulfill({ json: { courseId, enrolledAt: '2026-12-09T10:00:00Z' } });
  });
  await page.goto(lessonPath());
  await expect(page.getByRole('alert')).toContainText('Inscription requise');
  await page.getByRole('button', { name: "S'inscrire et commencer" }).click();
  await expect(page.getByRole('slider', { name: 'Position' })).toBeVisible();
});

test('unknown video: friendly error with a way out', { tag: '@local' }, async ({ page }) => {
  await mockLesson(page);
  await page.route('**/v1/videos/v4/playback', (route) =>
    route.fulfill(problem(404, 'video_not_found')),
  );
  await page.goto(lessonPath());
  await expect(page.getByRole('alert')).toContainText('Vidéo introuvable');
  await expect(page.getByRole('link', { name: "Retour à l'accueil" })).toBeVisible();
});

for (const viewport of viewports) {
  test(`lesson screenshots at ${viewport.width} px`, { tag: '@local' }, async ({ page }) => {
    await page.setViewportSize(viewport);
    await mockLesson(page);
    await openLesson(page);
    await expect(page.getByRole('heading', { name: 'La boucle while' })).toBeVisible();
    await page.screenshot({ path: `${shots}/24-lesson-${viewport.name}.png`, fullPage: true });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBe(0);

    await page.getByRole('button', { name: 'Vitesse' }).click();
    await expect(page.getByRole('option', { name: '1×' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    expect(await page.locator('video').evaluate((v: HTMLVideoElement) => v.playbackRate)).toBe(1.5);
    await expect(page.getByRole('button', { name: 'Vitesse' })).toBeFocused();
  });

  test(`lesson loading at ${viewport.width} px`, { tag: '@local' }, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.route('**/v1/me', (route) => route.fulfill({ json: learner }));
    await page.route('**/v1/**', () => undefined);
    await page.route('**/v1/me', (route) => route.fulfill({ json: learner }));
    await page.goto(lessonPath());
    await expect(page.getByRole('status', { name: 'Chargement' })).toBeVisible();
    await page.screenshot({ path: `${shots}/24-lesson-loading-${viewport.name}.png` });
  });
}
