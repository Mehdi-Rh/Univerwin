import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Route } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const shots = path.resolve(webRoot, '../../docs/for-ai/design/screens');
const clip = readFileSync(path.resolve(webRoot, '../../seed/media/clip-45s.mp4'));

/** Like MinIO: answers range requests with 206, so the preview can seek. */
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
  server = await createServer({ root: webRoot, logLevel: 'error', server: { port: 5210 } });
  await server.listen();
  base = server.resolvedUrls?.local[0] ?? 'http://localhost:5210/';
});
test.afterAll(async () => server.close());

const admin = { id: 'a', name: 'Amel Haddad', email: 'amel@univerwin.dz', role: 'admin' };
const COURSE = 'course-1';

const video = (id: string, chapterId: string, title: string, status = 'ready') => ({
  id,
  chapterId,
  title,
  status,
  durationSeconds: status === 'ready' ? 312 : null,
  sizeBytes: null,
  failureReason: null,
});

const options = (labels: string[], correct = 0) =>
  labels.map((label, i) => ({ id: `${label}-o${i}`, label, isCorrect: i === correct }));

const inVideoQuiz = () => ({
  id: 'qz1',
  chapterId: 'ch1',
  title: 'Vérifier SELECT',
  placement: 'in_video',
  videoId: 'v1',
  atSecond: 160,
  passScore: 70,
  required: true,
  questions: [
    {
      id: 'qa',
      prompt: 'Quelle clause choisit les colonnes ?',
      options: options(['SELECT', 'FROM', 'WHERE']),
    },
    { id: 'qb', prompt: 'Que désigne FROM ?', options: options(['La table à lire', 'Un filtre']) },
  ],
});

const endQuiz = () => ({
  id: 'qz2',
  chapterId: 'ch2',
  title: 'Bilan jointures',
  placement: 'chapter_end',
  videoId: null,
  atSecond: null,
  passScore: 70,
  required: true,
  questions: [
    {
      id: 'qc',
      prompt: 'Que renvoie INNER JOIN ?',
      options: options(['Les lignes liées', 'Tout']),
    },
  ],
});

const boardCourse = () => ({
  id: COURSE,
  title: 'Introduction à SQL',
  description: 'Lire et filtrer des données.',
  status: 'draft',
  coverKey: null,
  coverUrl: null,
  publishedAt: null,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  chapters: [
    {
      id: 'ch1',
      title: 'Premières requêtes',
      videos: [
        video('v1', 'ch1', 'SELECT et FROM'),
        video('v3', 'ch1', 'Trier avec ORDER BY', 'processing'),
      ],
      quizzes: [inVideoQuiz()],
    },
    {
      id: 'ch2',
      title: 'Jointures',
      videos: [video('v4', 'ch2', 'INNER JOIN')],
      quizzes: [endQuiz()],
    },
  ],
});

const problem = (status: number, code: string, extra = {}) => ({
  status,
  contentType: 'application/problem+json',
  body: JSON.stringify({ type: 'about:blank', title: 'x', status, code, ...extra }),
});

type Call = { method: string; path: string; body: unknown };
type Override = (route: Route, call: Call) => Promise<void> | undefined;

/** Answers like the API: new quizzes and questions get ids, writes echo the body. */
async function mockApi(page: Page, override?: Override) {
  const calls: Call[] = [];
  let created = 0;
  await page.route('**/v1/me', (route) => route.fulfill({ json: admin }));
  await page.route('**/media/clip.mp4', (route) =>
    route.fulfill(clipResponse(route.request().headers().range)),
  );
  await page.route('**/admin/v1/**', async (route) => {
    const request = route.request();
    const call = {
      method: request.method(),
      path: new URL(request.url()).pathname.replace('/admin/v1', ''),
      body: request.postDataJSON() as unknown,
    };
    calls.push(call);
    const handled = override?.(route, call);
    if (handled) return handled;
    const [, kind, id, action] = call.path.split('/');
    const body = (call.body ?? {}) as Record<string, unknown>;
    if (call.method === 'GET' && kind === 'courses' && action === 'stats') {
      return route.fulfill({
        json: {
          courseId: COURSE,
          enrolled: 3,
          chapters: [],
          videos: [],
          quizzes: [
            {
              quizId: 'qz1',
              chapterId: 'ch1',
              title: 'Vérifier SELECT',
              attempted: 2,
              passed: 1,
              passRate: 50,
              mostMissed: null,
            },
          ],
        },
      });
    }
    if (call.method === 'GET' && kind === 'courses') return route.fulfill({ json: boardCourse() });
    if (action === 'preview') {
      return route.fulfill({
        json: { url: `${base}media/clip.mp4`, expiresAt: '2026-12-09T23:00:00Z' },
      });
    }
    if (call.method === 'DELETE' || action === 'question-order') {
      return route.fulfill({ status: 204 });
    }
    if (action === 'quizzes') {
      return route.fulfill({
        status: 201,
        json: { ...inVideoQuiz(), ...body, id: 'new-quiz', chapterId: id, questions: [] },
      });
    }
    if (kind === 'quizzes' && call.method === 'PATCH') {
      return route.fulfill({ json: { ...inVideoQuiz(), ...body } });
    }
    const question = body as { prompt: string; options: { label: string; isCorrect: boolean }[] };
    const withIds = (questionId: string) => ({
      id: questionId,
      prompt: question.prompt,
      options: question.options.map((o, i) => ({ ...o, id: `${questionId}-o${i}` })),
    });
    if (action === 'questions') {
      created += 1;
      return route.fulfill({ status: 201, json: withIds(`new-q${created}`) });
    }
    return route.fulfill({ json: withIds(id ?? '') });
  });
  return calls;
}

const writes = (calls: Call[]) =>
  calls.filter((c) => c.method !== 'GET').map((c) => `${c.method} ${c.path}`);

async function openBuilder(page: Page) {
  await page.goto(`${base}admin/courses/${COURSE}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Introduction à SQL' })).toBeVisible();
}

async function addQuizFromVideo(page: Page) {
  await page.getByRole('button', { name: 'Actions de « SELECT et FROM »' }).click();
  await page.getByRole('menuitem', { name: 'Ajouter un quiz' }).click();
  return page.getByRole('dialog', { name: 'Quiz · « SELECT et FROM »' });
}

async function fillQuestion(page: Page, n: number, prompt: string, labels: string[]) {
  await page.getByLabel(`Énoncé de la question ${n}`).fill(prompt);
  for (const [i, label] of labels.entries()) {
    await page.getByLabel(`Option ${i + 1} de la question ${n}`, { exact: true }).fill(label);
  }
}

const saveButton = (page: Page) => page.getByRole('button', { name: 'Enregistrer' });

test('scrub to 1:05, "Placer le quiz ici" → atSecond 65', { tag: '@local' }, async ({ page }) => {
  const calls = await mockApi(page);
  await openBuilder(page);
  const drawer = await addQuizFromVideo(page);
  await expect(drawer.getByRole('radio', { name: 'Pendant la vidéo' })).toBeChecked();
  await expect(drawer.getByRole('radio', { name: 'Fin de chapitre' })).toBeEnabled();
  await expect(drawer.locator('video')).toHaveAttribute('src', `${base}media/clip.mp4`);

  const scrub = drawer.getByRole('slider', { name: 'Position dans la vidéo' });
  await scrub.fill('65');
  await expect(scrub).toHaveAttribute('aria-valuetext', '1:05 sur 5:12');
  await drawer.getByRole('button', { name: 'Placer le quiz ici' }).click();
  const moment = drawer.getByLabel('Moment du quiz (m:ss)');
  await expect(moment).toHaveValue('1:05');
  // Still editable by hand (P-06).
  await moment.fill('1:06');
  await moment.fill('1:05');

  await fillQuestion(page, 1, 'Quelle clause choisit les colonnes ?', ['SELECT', 'FROM']);
  await drawer.getByLabel('Bonne réponse : option 1 de la question 1').check();
  await expect(drawer.getByText('Tout est valide')).toBeVisible();
  await saveButton(page).click();
  await expect(page.getByText('Quiz ajouté')).toBeVisible();
  await expect(drawer).toBeHidden();

  expect(writes(calls)).toEqual(['POST /chapters/ch1/quizzes', 'POST /quizzes/new-quiz/questions']);
  expect(calls.find((c) => c.path === '/chapters/ch1/quizzes')?.body).toEqual({
    title: 'Quiz à 1:05',
    placement: 'in_video',
    videoId: 'v1',
    atSecond: 65,
    passScore: 70,
    required: true,
  });
  expect(calls.find((c) => c.path === '/quizzes/new-quiz/questions')?.body).toEqual({
    prompt: 'Quelle clause choisit les colonnes ?',
    options: [
      { label: 'SELECT', isCorrect: true },
      { label: 'FROM', isCorrect: false },
    ],
  });
});

test(
  'save stays disabled with the reason until the form is valid',
  { tag: '@local' },
  async ({ page }) => {
    const calls = await mockApi(page);
    await openBuilder(page);
    const drawer = await addQuizFromVideo(page);
    const reason = drawer.locator('footer span').first();

    await expect(saveButton(page)).toBeDisabled();
    await expect(reason).toHaveText('4 points à corriger');
    await expect(saveButton(page)).toHaveAccessibleDescription('4 points à corriger');
    await expect(drawer.getByText('Choisissez un moment entre 0:01 et 5:11.')).toBeVisible();

    await drawer.getByLabel('Moment du quiz (m:ss)').fill('2:40');
    await expect(reason).toHaveText('3 points à corriger dans la question 1');
    const card = drawer.getByRole('region', { name: 'Question 1' });
    await expect(card.getByRole('alert')).toContainText("Écrivez l'énoncé.");

    await fillQuestion(page, 1, 'Que désigne FROM ?', ['La table à lire']);
    await card.getByRole('button', { name: "Retirer l'option 2 de la question 1" }).click();
    await expect(card.getByRole('alert')).toHaveText(
      'Ajoutez au moins 2 options.Cochez au moins une bonne réponse.',
    );
    await expect(reason).toHaveText('2 points à corriger dans la question 1');

    await card.getByRole('button', { name: 'Option', exact: true }).click();
    await drawer.getByLabel('Option 2 de la question 1', { exact: true }).fill('Un filtre');
    await drawer.getByLabel('Bonne réponse : option 1 de la question 1').check();
    await expect(reason).toHaveText('Tout est valide');
    await expect(saveButton(page)).toBeEnabled();

    // A blank new question blocks again.
    await drawer.getByRole('button', { name: 'Question', exact: true }).click();
    await expect(reason).toHaveText('3 points à corriger dans la question 2');
    await drawer.getByRole('button', { name: 'Supprimer la question 2' }).click();
    await expect(saveButton(page)).toBeEnabled();
    expect(writes(calls)).toEqual([]);
  },
);

test('server 422 maps onto the right field', { tag: '@local' }, async ({ page }) => {
  let refusal = problem(422, 'at_second_out_of_range');
  await mockApi(page, (route, call) =>
    call.method === 'POST' && call.path === '/chapters/ch1/quizzes'
      ? route.fulfill(refusal)
      : undefined,
  );
  await openBuilder(page);
  const drawer = await addQuizFromVideo(page);
  await drawer.getByLabel('Moment du quiz (m:ss)').fill('5:11');
  await fillQuestion(page, 1, 'Que désigne FROM ?', ['La table', 'Un filtre']);
  await drawer.getByLabel('Bonne réponse : option 1 de la question 1').check();
  await saveButton(page).click();

  const moment = drawer.getByLabel('Moment du quiz (m:ss)');
  await expect(moment).toHaveAttribute('aria-invalid', 'true');
  await expect(moment).toHaveAccessibleDescription(
    'Choisissez un moment compris dans la durée de la vidéo.',
  );
  await expect(saveButton(page)).toBeDisabled();

  refusal = problem(422, 'validation_failed', {
    errors: [{ path: 'body.title', message: 'Titre trop long.' }],
  });
  await moment.fill('5:10');
  await saveButton(page).click();
  await expect(drawer.getByLabel('Titre (facultatif)')).toHaveAccessibleDescription(
    'Titre trop long.',
  );
  await expect(drawer).toBeVisible();
});

test('other refusals show the shared message', { tag: '@local' }, async ({ page }) => {
  for (const [code, title] of [
    ['video_not_ready', 'Vidéo pas encore prête'],
    ['limit_reached', 'Limite atteinte'],
  ] as const) {
    await page.unrouteAll();
    await mockApi(page, (route, call) =>
      call.method === 'POST' ? route.fulfill(problem(409, code)) : undefined,
    );
    await openBuilder(page);
    const drawer = await addQuizFromVideo(page);
    await drawer.getByLabel('Moment du quiz (m:ss)').fill('1:00');
    await fillQuestion(page, 1, 'Q', ['A', 'B']);
    await drawer.getByLabel('Bonne réponse : option 1 de la question 1').check();
    await saveButton(page).click();
    await expect(page.getByText(title)).toBeVisible();
    await expect(drawer).toBeVisible();
  }
});

test(
  'edit: history note, reorder, edit and delete questions',
  { tag: '@local' },
  async ({ page }) => {
    // Both question cards on screen, so the keyboard drag has a target in view.
    await page.setViewportSize({ width: 1280, height: 2000 });
    const calls = await mockApi(page);
    await openBuilder(page);
    await page.getByRole('button', { name: 'Modifier : Quiz à 2:40 · 2 questions' }).click();
    const drawer = page.getByRole('dialog', { name: 'Quiz · « SELECT et FROM »' });
    await expect(drawer.getByLabel('Titre (facultatif)')).toHaveValue('Vérifier SELECT');
    await expect(drawer.getByLabel('Moment du quiz (m:ss)')).toHaveValue('2:40');
    await expect(
      drawer.getByText(
        "2 apprenants ont déjà répondu : leurs tentatives gardent la version d'origine.",
      ),
    ).toHaveCount(2);

    // Keyboard reorder: Space, arrow, Space.
    const handle = drawer.getByRole('button', { name: 'Déplacer la question 1' });
    await handle.focus();
    await page.keyboard.press('Space');
    await expect(handle).toHaveAttribute('aria-pressed', 'true');
    // dnd-kit measures the cards just after Space; an arrow sent before that is ignored.
    await expect(async () => {
      await page.keyboard.press('ArrowDown');
      await expect(page.locator('[id^="DndLiveRegion"]').last()).toContainText(
        'position question 2',
        { timeout: 300 },
      );
    }).toPass();
    await page.keyboard.press('Space');
    await expect(drawer.getByLabel('Énoncé de la question 1')).toHaveValue('Que désigne FROM ?');

    await drawer.getByLabel('Énoncé de la question 1').fill('Que désigne FROM ? (v2)');
    await drawer.getByRole('button', { name: 'Question', exact: true }).click();
    await fillQuestion(page, 3, 'Que fait WHERE ?', ['Filtre', 'Trie']);
    await drawer.getByLabel('Bonne réponse : option 1 de la question 3').check();
    await drawer.getByRole('button', { name: 'Supprimer la question 2' }).click();
    await drawer.getByLabel('Seuil de réussite · 70 %').fill('80');
    const required = drawer.getByRole('switch', { name: 'Requis pour le certificat' });
    await required.focus();
    await page.keyboard.press('Space');
    await expect(required).not.toBeChecked();
    await saveButton(page).click();
    await expect(page.getByText('Quiz enregistré')).toBeVisible();

    expect(writes(calls)).toEqual([
      'PATCH /quizzes/qz1',
      'DELETE /questions/qa',
      'PATCH /questions/qb',
      'POST /quizzes/qz1/questions',
    ]);
    expect(calls.find((c) => c.path === '/quizzes/qz1')?.body).toEqual({
      passScore: 80,
      required: false,
    });
  },
);

test('end of chapter: placement locked, delete asks first', { tag: '@local' }, async ({ page }) => {
  const calls = await mockApi(page);
  await openBuilder(page);
  await page
    .getByRole('button', { name: 'Modifier : Quiz de fin de chapitre · 1 question' })
    .click();
  const drawer = page.getByRole('dialog', { name: 'Quiz de fin · « Jointures »' });
  await expect(drawer.getByRole('radio', { name: 'Fin de chapitre' })).toBeChecked();
  await expect(
    drawer.getByText("S'ouvre après la dernière vidéo du chapitre « Jointures »"),
  ).toBeVisible();
  await expect(drawer.locator('video')).toHaveCount(0);

  await drawer.getByRole('button', { name: 'Supprimer le quiz…' }).click();
  const confirm = page.getByRole('alertdialog', { name: 'Supprimer ce quiz ?' });
  await expect(confirm).toContainText('Les tentatives des apprenants sont conservées.');
  await confirm.getByRole('button', { name: 'Annuler' }).click();
  expect(writes(calls)).toEqual([]);
  await drawer.getByRole('button', { name: 'Supprimer le quiz…' }).click();
  await confirm.getByRole('button', { name: 'Supprimer' }).click();
  await expect(page.getByText('Quiz supprimé')).toBeVisible();
  expect(writes(calls)).toEqual(['DELETE /quizzes/qz2']);
});

test('"+ Quiz" waits for a ready video (A8)', { tag: '@local' }, async ({ page }) => {
  await mockApi(page);
  await openBuilder(page);
  await page.getByRole('button', { name: 'Actions de « Trier avec ORDER BY »' }).click();
  await expect(page.getByRole('menuitem', { name: 'Ajouter un quiz' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await page.keyboard.press('Escape');
  // The chapter button: chapter 1 has no end quiz yet, chapter 2 has one so its quiz goes in the video.
  await page
    .getByRole('region', { name: 'Chapitre 1 · Premières requêtes' })
    .getByRole('button', { name: 'Quiz', exact: true })
    .click();
  await expect(
    page.getByRole('dialog', { name: 'Quiz de fin · « Premières requêtes »' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await page
    .getByRole('region', { name: 'Chapitre 2 · Jointures' })
    .getByRole('button', { name: 'Quiz', exact: true })
    .click();
  const drawer = page.getByRole('dialog', { name: 'Quiz · « INNER JOIN »' });
  await expect(drawer.getByRole('radio', { name: 'Fin de chapitre' })).toBeDisabled();
});

test('preview loading and error states; keyboard and axe', { tag: '@local' }, async ({ page }) => {
  let preview: 'slow' | 'broken' | 'ok' = 'slow';
  await mockApi(page, (route, call) => {
    if (!call.path.endsWith('/preview') || preview === 'ok') return undefined;
    return preview === 'slow'
      ? new Promise(() => undefined)
      : route.fulfill(problem(409, 'video_not_ready'));
  });
  await openBuilder(page);
  const drawer = await addQuizFromVideo(page);
  await expect(drawer.locator('.animate-pulse')).toBeVisible();
  await page.keyboard.press('Escape');

  preview = 'broken';
  await page.reload();
  const again = await addQuizFromVideo(page);
  await expect(again.getByRole('alert').first()).toContainText('Aperçu indisponible');
  preview = 'ok';
  await again.getByRole('button', { name: 'Réessayer' }).click();
  await expect(again.locator('video')).toBeVisible();

  // Keyboard only: focus moves through the placement, title and preview controls.
  await again.getByRole('radio', { name: 'Pendant la vidéo' }).focus();
  await page.keyboard.press('Tab');
  await expect(again.getByLabel('Titre (facultatif)')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(again.getByRole('slider', { name: 'Position dans la vidéo' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(again.getByLabel('Moment du quiz (m:ss)')).toHaveValue('0:01');

  const result = await new AxeBuilder({ page }).include('dialog[open]').analyze();
  expect(result.violations.map((v) => v.id)).toEqual([]);
});

for (const viewport of [
  { name: 'desktop', width: 1280, height: 1800 },
  { name: 'mobile', width: 375, height: 812 },
]) {
  test(`screenshots ${viewport.name}`, { tag: '@local' }, async ({ page }) => {
    await page.setViewportSize(viewport);
    await mockApi(page);
    await openBuilder(page);
    await page.getByRole('button', { name: 'Modifier : Quiz à 2:40 · 2 questions' }).click();
    const drawer = page.getByRole('dialog', { name: 'Quiz · « SELECT et FROM »' });
    // Board 11: question 2 left with one option and no right answer.
    await drawer.getByRole('button', { name: "Retirer l'option 2 de la question 2" }).click();
    await drawer.getByLabel('Bonne réponse : option 1 de la question 2').uncheck();
    await expect(drawer.locator('footer span').first()).toHaveText(
      '2 points à corriger dans la question 2',
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      viewport.width,
    );
    await drawer.locator('.overflow-y-auto').evaluate((body) => body.scrollTo(0, 0));
    await page.screenshot({
      path: `${shots}/30-quiz-drawer-${viewport.name}.png`,
      animations: 'disabled',
    });
    if (viewport.name !== 'desktop') return;
    await page.keyboard.press('Escape');
    await page
      .getByRole('button', { name: 'Modifier : Quiz de fin de chapitre · 1 question' })
      .click();
    await expect(page.getByRole('dialog', { name: 'Quiz de fin · « Jointures »' })).toBeVisible();
    await page.screenshot({
      path: `${shots}/30-quiz-drawer-end-desktop.png`,
      animations: 'disabled',
    });
  });
}
