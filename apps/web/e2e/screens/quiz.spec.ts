import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Request } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const shots = path.resolve(webRoot, '../../docs/for-ai/design/screens');
const clip = readFileSync(path.resolve(webRoot, '../../seed/media/clip-45s.mp4'));

/** Like MinIO: answers range requests with 206, so the video can seek (see lesson.spec.ts). */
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
  server = await createServer({ root: webRoot, logLevel: 'error', server: { port: 5196 } });
  await server.listen();
  base = server.resolvedUrls?.local[0] ?? 'http://localhost:5196/';
});
test.afterAll(async () => server.close());

const viewports = [
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'mobile', width: 375, height: 812 },
] as const;

const learner = { id: 'l', name: 'Sara Benali', email: 'sara@univerwin.dz', role: 'learner' };
const courseId = '00000000-0000-4000-8000-000000000001';
const videoPath = (query = '') => `${base}courses/${courseId}/videos/v4${query}`;
const quizPath = (quizId: string) => `${base}courses/${courseId}/quizzes/${quizId}`;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const video = (id: string, title: string, extra = {}) => ({
  id,
  title,
  durationSeconds: 45,
  lastPosition: 0,
  creditedSeconds: 0,
  completed: false,
  ...extra,
});
const outlineQuiz = (id: string, extra = {}) => ({
  id,
  title: 'Les boucles',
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

const outline = (endLocked: boolean) => ({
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
        video('v4', 'La boucle while', {
          creditedSeconds: 12,
          lastPosition: 10,
          completed: !endLocked,
        }),
      ],
      quizzes: [
        outlineQuiz('q3', { placement: 'in_video', videoId: 'v4', atSecond: 30 }),
        outlineQuiz('q4', { locked: endLocked }),
      ],
    },
    { id: 'ch3', title: 'Fonctions', videos: [video('v5', 'Définir une fonction')], quizzes: [] },
  ],
});

const inVideoQuiz = {
  id: 'q3',
  title: 'La boucle while',
  placement: 'in_video',
  videoId: 'v4',
  atSecond: 30,
  required: true,
  passScore: 70,
  bestScore: null,
  passed: false,
  questions: [
    {
      id: 'qa',
      prompt: "Si i part de 0, combien de fois s'affiche un nombre ?",
      options: [
        { id: 'oa1', label: '2 fois' },
        { id: 'oa2', label: '3 fois' },
        { id: 'oa3', label: 'Une infinité de fois' },
      ],
    },
  ],
};

const endQuiz = {
  ...inVideoQuiz,
  id: 'q4',
  title: 'Les boucles',
  placement: 'chapter_end',
  videoId: null,
  atSecond: null,
  questions: [
    {
      id: 'qb',
      prompt: 'Quelle boucle choisir quand on connaît le nombre de tours ?',
      options: [
        { id: 'ob1', label: 'for' },
        { id: 'ob2', label: 'while' },
      ],
    },
    {
      id: 'qc',
      prompt: "Que fait l'instruction break ?",
      options: [
        { id: 'oc1', label: 'Elle sort de la boucle' },
        { id: 'oc2', label: 'Elle passe au tour suivant' },
      ],
    },
  ],
};

const failed = {
  attemptId: 't1',
  score: 0,
  passed: false,
  bestScore: 0,
  questions: [{ questionId: 'qa', correct: false }],
};
const endResult = {
  attemptId: 't2',
  score: 50,
  passed: false,
  bestScore: 50,
  questions: [
    { questionId: 'qb', correct: true },
    { questionId: 'qc', correct: false },
  ],
};

const problem = (status: number, code: string) => ({
  status,
  contentType: 'application/problem+json',
  body: JSON.stringify({ type: 'about:blank', title: 'x', status, code }),
});

type Reply = (request: Request, count: number) => Promise<object> | object;
type Mock = {
  markers?: { quizId: string; atSecond: number; submitted: boolean }[];
  resumeAt?: number;
  endLocked?: boolean;
  quiz?: (quizId: string) => object;
  attempt?: Reply;
};

async function mockApi(page: Page, mock: Mock = {}) {
  const posts: Request[] = [];
  await page.route('**/v1/me', (route) => route.fulfill({ json: learner }));
  await page.route(`**/v1/courses/${courseId}`, (route) =>
    route.fulfill({ json: outline(mock.endLocked ?? false) }),
  );
  await page.route('**/media/*.mp4', (route) =>
    route.fulfill(clipResponse(route.request().headers().range)),
  );
  await page.route('**/v1/videos/v4/playback', (route) =>
    route.fulfill({
      json: {
        videoId: 'v4',
        url: `${base}media/clip.mp4`,
        expiresAt: '2026-12-09T12:00:00Z',
        durationSeconds: 45,
        resumeAt: mock.resumeAt ?? 10,
        creditedSeconds: Math.max(12, (mock.resumeAt ?? 10) + 1),
        completed: false,
        quizMarkers: mock.markers ?? [{ quizId: 'q3', atSecond: 30, submitted: false }],
      },
    }),
  );
  await page.route('**/v1/videos/v4/progress', (route) =>
    route.fulfill({ json: { lastPosition: 30, creditedSeconds: 30, completed: false } }),
  );
  await page.route(/\/v1\/quizzes\/(q3|q4)$/, (route) => {
    const quizId = route.request().url().endsWith('q4') ? 'q4' : 'q3';
    const fallback = quizId === 'q4' ? endQuiz : inVideoQuiz;
    return route.fulfill({ json: mock.quiz?.(quizId) ?? fallback });
  });
  await page.route(/\/v1\/quizzes\/q[34]\/attempts$/, async (route) => {
    posts.push(route.request());
    const reply = (await mock.attempt?.(route.request(), posts.length)) ?? {
      status: 201,
      json: route.request().url().includes('q4') ? endResult : failed,
    };
    return route.fulfill(reply);
  });
  return posts;
}

const media = (page: Page) =>
  page.locator('video').evaluate((element: HTMLVideoElement) => ({
    paused: element.paused,
    ready: element.readyState,
  }));

const axe = (page: Page, selector: string) =>
  new AxeBuilder({ page })
    .include(selector)
    .analyze()
    .then((result) => result.violations);

/** Plays from 0:28 until the player stops at the 0:30 marker. */
async function reachQuiz(page: Page) {
  await page.goto(videoPath());
  await expect.poll(async () => (await media(page)).ready).toBeGreaterThanOrEqual(1);
  await page.getByRole('button', { name: 'Lecture' }).click();
  await expect(
    page.getByRole('dialog', { name: `Quiz · 0:30 · requis ${inVideoQuiz.questions[0]?.prompt}` }),
  ).toBeVisible({ timeout: 8000 });
  const dialog = page.getByRole('dialog');
  return dialog;
}

test(
  'the video pauses at the marker, the overlay opens, Tab/Enter answer it, focus goes back to the player',
  { tag: '@local' },
  async ({ page }) => {
    const posts = await mockApi(page, { resumeAt: 28.5 });
    const dialog = await reachQuiz(page);
    expect((await media(page)).paused).toBe(true);

    // L12, L13: the hint on every question; Valider disabled with its reason.
    await expect(dialog.getByText('Quiz · 0:30 · requis')).toBeVisible();
    await expect(dialog.getByText('Une ou plusieurs réponses possibles')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Valider' })).toBeDisabled();
    await expect(dialog.getByText('Choisissez au moins une réponse')).toBeVisible();
    // Focus is inside the overlay.
    await expect(dialog.getByRole('heading')).toBeFocused();
    expect(await axe(page, '[role="dialog"]')).toEqual([]);

    // Keyboard only: Tab to the first option, Space ticks it, Tab to Valider, Enter sends.
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('checkbox', { name: '2 fois' })).toBeFocused();
    await page.keyboard.press('Space');
    await expect(dialog.getByText('Choisissez au moins une réponse')).toHaveCount(0);
    for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
    await expect(dialog.getByRole('button', { name: 'Valider' })).toBeFocused();
    // Focus stays in the overlay: Tab on the last control comes back to the first.
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('checkbox', { name: '2 fois' })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Enter');

    // L14 feedback, read aloud, focused; right/wrong only, no option shown (A-25).
    await expect(dialog.getByRole('heading', { name: 'Pas encore réussi · 0 %' })).toBeFocused();
    await expect(dialog.locator('[aria-live="polite"]')).toContainText('Faux');
    await expect(dialog).toContainText(
      'Vous pouvez continuer la vidéo ; ce quiz est requis pour le certificat, réessayez quand vous voulez.',
    );
    for (const option of inVideoQuiz.questions[0]?.options ?? []) {
      await expect(dialog.getByText(option.label, { exact: true })).toHaveCount(0);
    }
    expect(await page.content()).not.toMatch(/isCorrect|correctOption/);
    expect(await axe(page, '[role="dialog"]')).toEqual([]);
    expect(posts).toHaveLength(1);
    expect(posts[0]?.postDataJSON()).toMatchObject({
      answers: [{ questionId: 'qa', optionIds: ['oa1'] }],
    });

    // Tab reaches Réessayer and Continuer; Enter on Continuer closes and focus returns to the player.
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('button', { name: 'Réessayer' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('button', { name: 'Continuer la vidéo' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^(Lecture|Pause)$/ })).toBeFocused();
    // Submitted: playing over 0:30 again does not stop (A-24).
    await expect.poll(async () => (await media(page)).paused, { timeout: 5000 }).toBe(false);
  },
);

test(
  'double click on Valider sends one attempt with a UUID Idempotency-Key',
  { tag: '@local' },
  async ({ page }) => {
    const posts = await mockApi(page, {
      attempt: async () => {
        await new Promise((resolve) => setTimeout(resolve, 400));
        return { status: 201, json: failed };
      },
    });
    await page.goto(videoPath('?quiz=q3'));
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('checkbox', { name: '3 fois' }).check();
    await dialog.getByRole('button', { name: 'Valider' }).dblclick();
    await expect(dialog.getByRole('button', { name: 'Envoi…' })).toHaveAttribute(
      'aria-busy',
      'true',
    );
    await expect(dialog.getByText('Pas encore réussi · 0 %')).toBeVisible();
    expect(posts).toHaveLength(1);
    expect(posts[0]?.headers()['idempotency-key']).toMatch(uuid);
  },
);

test(
  'a retried send keeps its key; "Réessayer" is a new attempt with a new key',
  { tag: '@local' },
  async ({ page }) => {
    const posts = await mockApi(page, {
      // First send: the server is still busy with it (409 request_in_progress) → wait and ask again.
      attempt: (_request, count) =>
        count === 1 ? problem(409, 'request_in_progress') : { status: 201, json: failed },
    });
    await page.goto(videoPath('?quiz=q3'));
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('checkbox', { name: '2 fois' }).check();
    await dialog.getByRole('button', { name: 'Valider' }).click();
    await expect(dialog.getByText('Pas encore réussi · 0 %')).toBeVisible({ timeout: 5000 });
    expect(posts).toHaveLength(2);
    const [first, second] = posts.map((request) => request.headers()['idempotency-key']);
    expect(second).toBe(first);

    await dialog.getByRole('button', { name: 'Réessayer' }).click();
    await expect(dialog.getByRole('checkbox', { name: '2 fois' })).not.toBeChecked();
    await dialog.getByRole('checkbox', { name: '2 fois' }).check();
    await dialog.getByRole('button', { name: 'Valider' }).click();
    await expect(dialog.getByText('Pas encore réussi · 0 %')).toBeVisible();
    expect(posts[2]?.headers()['idempotency-key']).not.toBe(first);
  },
);

const submitErrors = [
  ['answers_mismatch', 422, 'Le quiz a changé'],
  ['quiz_locked', 409, 'Quiz pas encore ouvert'],
  ['idempotency_key_reused', 409, 'Réponses déjà envoyées'],
  ['not_enrolled', 403, 'Inscription requise'],
] as const;

for (const [code, status, title] of submitErrors) {
  test(`submit error ${code} goes through the code map`, { tag: '@local' }, async ({ page }) => {
    await mockApi(page, { attempt: () => problem(status, code) });
    await page.goto(videoPath('?quiz=q3'));
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('checkbox', { name: '2 fois' }).check();
    await dialog.getByRole('button', { name: 'Valider' }).click();
    await expect(page.getByText(title, { exact: true })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Valider' })).toBeVisible();
  });
}

test('quiz that fails to load: error inside the overlay', { tag: '@local' }, async ({ page }) => {
  await mockApi(page);
  await page.route(/\/v1\/quizzes\/q3$/, (route) => route.fulfill(problem(500, 'internal_error')));
  await page.goto(videoPath('?quiz=q3'));
  await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Réessayer' })).toBeVisible();
});

test(
  'a submitted marker is a button to retake the quiz (L9); outline quiz links open the overlay',
  { tag: '@local' },
  async ({ page }) => {
    await mockApi(page, { markers: [{ quizId: 'q3', atSecond: 30, submitted: true }] });
    await page.goto(videoPath());
    await page.getByRole('button', { name: 'Refaire le quiz à 0:30' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();

    await page.goto(quizPath('q3'));
    await expect(page).toHaveURL(/\/videos\/v4\?quiz=q3$/);
    await expect(page.getByRole('dialog')).toBeVisible();
  },
);

test(
  'end-of-chapter quiz in place of the player: locked with its reason, then answered',
  { tag: '@local' },
  async ({ page }) => {
    await mockApi(page, { endLocked: true });
    await page.goto(quizPath('q4'));
    await expect(
      page.getByText('Terminez « La boucle while » pour débloquer ce quiz.').first(),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Reprendre « La boucle while »' })).toBeVisible();
    await expect(page.locator('video')).toHaveCount(0);

    await mockApi(page);
    await page.goto(quizPath('q4'));
    const section = page.getByRole('region', { name: 'Les boucles', exact: true });
    await expect(section.getByText('Quiz de fin de chapitre · requis · seuil 70 %')).toBeVisible();
    await expect(section.getByText('Une ou plusieurs réponses possibles')).toHaveCount(2);
    await section.getByRole('checkbox', { name: 'for' }).check();
    await expect(section.getByText('Répondez à chaque question pour valider')).toBeVisible();
    await section.getByRole('checkbox', { name: 'Elle passe au tour suivant' }).check();
    await section.getByRole('button', { name: 'Valider le quiz' }).click();
    await expect(
      section.getByRole('heading', { name: 'Pas encore réussi · 50 % (70 % requis)' }),
    ).toBeFocused();
    await expect(section.getByText('Juste', { exact: true })).toHaveCount(1);
    await expect(section.getByText('Faux', { exact: true })).toHaveCount(1);
    await expect(section.getByRole('link', { name: 'Chapitre suivant' })).toHaveAttribute(
      'href',
      `/courses/${courseId}/videos/v5`,
    );
    expect(await axe(page, 'main')).toEqual([]);
  },
);

for (const viewport of viewports) {
  test(`quiz screenshots at ${viewport.width} px`, { tag: '@local' }, async ({ page }) => {
    await page.setViewportSize(viewport);
    await mockApi(page);
    await page.goto(videoPath('?quiz=q3'));
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('checkbox', { name: '3 fois' }).check();
    await page.screenshot({
      path: `${shots}/25-quiz-overlay-${viewport.name}.png`,
      animations: 'disabled',
    });
    await dialog.getByRole('button', { name: 'Valider' }).click();
    await expect(dialog.getByText('Pas encore réussi · 0 %')).toBeVisible();
    await page.screenshot({
      path: `${shots}/25-quiz-feedback-${viewport.name}.png`,
      animations: 'disabled',
    });

    await page.goto(quizPath('q4'));
    await page.getByRole('button', { name: 'Valider le quiz' }).waitFor();
    await page.screenshot({
      path: `${shots}/25-quiz-chapter-${viewport.name}.png`,
      fullPage: true,
    });
    await page.getByRole('checkbox', { name: 'for' }).check();
    await page.getByRole('checkbox', { name: 'Elle sort de la boucle' }).check();
    await page.getByRole('button', { name: 'Valider le quiz' }).click();
    await expect(page.getByText('Pas encore réussi · 50 % (70 % requis)')).toBeVisible();
    await page.screenshot({
      path: `${shots}/25-quiz-chapter-result-${viewport.name}.png`,
      fullPage: true,
    });

    await mockApi(page, { endLocked: true });
    await page.goto(quizPath('q4'));
    await page.getByText('Quiz verrouillé').waitFor();
    await page.screenshot({
      path: `${shots}/25-quiz-locked-${viewport.name}.png`,
      fullPage: true,
      animations: 'disabled',
    });

    // Board 14 loading state: the quiz request hangs.
    await page.route(/\/v1\/quizzes\/q3$/, () => undefined);
    await page.goto(videoPath('?quiz=q3'));
    await expect(
      page.getByRole('dialog').getByRole('status', { name: 'Chargement' }),
    ).toBeVisible();
    await page.screenshot({
      path: `${shots}/25-quiz-loading-${viewport.name}.png`,
      animations: 'disabled',
    });
  });
}
