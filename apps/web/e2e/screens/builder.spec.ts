import { expect, test, type Page, type Route } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const shots = path.resolve(webRoot, '../../docs/for-ai/design/screens');

let server: ViteDevServer;
let base: string;

test.beforeAll(async () => {
  server = await createServer({ root: webRoot, logLevel: 'error', server: { port: 5199 } });
  await server.listen();
  base = server.resolvedUrls?.local[0] ?? 'http://localhost:5199/';
});
test.afterAll(async () => server.close());

const viewports = [
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'mobile', width: 375, height: 812 },
] as const;

const admin = { id: 'a', name: 'Amel Haddad', email: 'amel@univerwin.dz', role: 'admin' };
const COURSE = 'course-1';

const video = (id: string, chapterId: string, title: string, status = 'ready') => ({
  id,
  chapterId,
  title,
  status,
  durationSeconds: status === 'ready' ? 312 : null,
  sizeBytes: null,
  failureReason: status === 'failed' ? 'The file is not a readable video.' : null,
});

const quiz = (id: string, chapterId: string, extra: object) => ({
  id,
  chapterId,
  title: 'Quiz',
  placement: 'chapter_end',
  videoId: null,
  atSecond: null,
  passScore: 70,
  required: true,
  questions: [1, 2, 3].map((n) => ({ id: `${id}-q${n}`, prompt: 'p', options: [] })),
  ...extra,
});

/** Board 10: three video states that block publishing, an in-video and an end quiz. */
function boardCourse(status = 'draft') {
  return {
    id: COURSE,
    title: 'Introduction à SQL',
    description: 'Lire et filtrer des données avec SELECT, WHERE et les jointures.',
    status,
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
          video('v2', 'ch1', 'Filtrer avec WHERE', 'uploading'),
          video('v3', 'ch1', 'Trier avec ORDER BY', 'processing'),
        ],
        quizzes: [
          quiz('qz1', 'ch1', {
            placement: 'in_video',
            videoId: 'v1',
            atSecond: 160,
            questions: [1, 2].map((n) => ({ id: `q${n}`, prompt: 'p', options: [] })),
          }),
        ],
      },
      {
        id: 'ch2',
        title: 'Jointures',
        videos: [video('v4', 'ch2', 'INNER JOIN', 'failed')],
        quizzes: [quiz('qz2', 'ch2', {})],
      },
    ],
  };
}

type Course = ReturnType<typeof boardCourse>;

const readyCourse = (status = 'draft') => {
  const course = boardCourse(status);
  for (const chapter of course.chapters) for (const v of chapter.videos) v.status = 'ready';
  return course;
};

const problem = (status: number, code: string, extra = {}) => ({
  status,
  contentType: 'application/problem+json',
  body: JSON.stringify({ type: 'about:blank', title: 'x', status, code, ...extra }),
});

type Call = { method: string; path: string; body: unknown };
type Override = (route: Route, call: Call) => Promise<void> | undefined;

/** A small in-memory API: reorders and edits change the course, so a reload shows them. */
async function mockApi(page: Page, course: Course, override?: Override) {
  const calls: Call[] = [];
  const chapters = () => course.chapters;
  await page.route('**/v1/me', (route) => route.fulfill({ json: admin }));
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
    const body = call.body as { chapterIds: string[]; videoIds: string[]; title: string };
    const [, kind, id, action] = call.path.split('/');
    if (call.method === 'GET' && kind === 'courses' && id === COURSE) {
      return route.fulfill({ json: course });
    }
    if (action === 'chapter-order') {
      course.chapters = body.chapterIds.map((cid) => chapters().find((c) => c.id === cid)!);
      return route.fulfill({ status: 204 });
    }
    if (action === 'video-order') {
      const all = chapters().flatMap((c) => c.videos);
      for (const chapter of chapters()) {
        chapter.videos = chapter.videos.filter((v) => !body.videoIds.includes(v.id));
      }
      const target = chapters().find((c) => c.id === id)!;
      target.videos = body.videoIds.map((vid) => ({
        ...all.find((v) => v.id === vid)!,
        chapterId: id!,
      }));
      return route.fulfill({ status: 204 });
    }
    if (call.method === 'PATCH' && kind === 'chapters') {
      chapters().find((c) => c.id === id)!.title = body.title;
      return route.fulfill({ json: chapters().find((c) => c.id === id) });
    }
    if (call.method === 'PATCH' && kind === 'courses') {
      Object.assign(course, body);
      return route.fulfill({ json: course });
    }
    if (call.method === 'POST' && action === 'chapters') {
      const chapter = {
        id: `ch${chapters().length + 1}`,
        title: body.title,
        videos: [],
        quizzes: [],
      };
      course.chapters.push(chapter);
      return route.fulfill({ status: 201, json: chapter });
    }
    if (call.method === 'POST' && (action === 'publish' || action === 'archive')) {
      course.status = action === 'publish' ? 'published' : 'archived';
      return route.fulfill({ json: course });
    }
    if (call.method === 'DELETE') return route.fulfill({ status: 204 });
    // Admin list after a delete.
    return route.fulfill({
      json: {
        items: [],
        nextCursor: null,
        summary: { learners: 0, active7d: 0, avgCompletion: null, avgScore: null },
      },
    });
  });
  return calls;
}

const chapterTitles = (page: Page) => page.locator('main section h3').allInnerTexts();
const videoTitles = (page: Page, chapter: number) =>
  page
    .locator('main section')
    .nth(chapter)
    .locator('li[id^="video-"] > div:first-child > span.flex-1')
    .allInnerTexts();

/** Space, one arrow, Space; waits for dnd-kit between keys as a person would. */
async function keyboardDrag(page: Page, handleName: string, overName: string) {
  const handle = page.getByRole('button', { name: handleName });
  await handle.focus();
  await page.keyboard.press('Space');
  await expect(handle).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('[id^="DndLiveRegion"]')).toContainText(`position ${overName}`);
  await page.keyboard.press('Space');
  return handle;
}

async function open(page: Page) {
  await page.goto(`${base}admin/courses/${COURSE}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Introduction à SQL' })).toBeVisible();
}

test(
  'shows the tree as on the board, with counts and quiz rows',
  { tag: '@local' },
  async ({ page }) => {
    await mockApi(page, boardCourse());
    await open(page);
    expect(await chapterTitles(page)).toEqual([
      'Chapitre 1 · Premières requêtes',
      'Chapitre 2 · Jointures',
    ]);
    await expect(page.getByText('3 vidéos · 1 quiz')).toBeVisible();
    await expect(page.getByText('1 vidéo · fin de chapitre')).toBeVisible();
    await expect(page.getByText('Quiz à 2:40 · 2 questions')).toBeVisible();
    await expect(page.getByText('Quiz de fin de chapitre · 3 questions')).toBeVisible();
    await expect(page.getByText('requis · seuil 70 %')).toHaveCount(2);
    await expect(page.getByText('5:12')).toBeVisible();
    for (const word of ['Prête', 'Envoi', 'En traitement', 'Échec']) {
      await expect(page.getByText(word, { exact: true })).toBeVisible();
    }
    await expect(page.getByRole('link', { name: 'Contenu' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(page.getByRole('link', { name: 'Statistiques' })).toHaveAttribute(
      'href',
      `/admin/courses/${COURSE}/stats`,
    );
  },
);

test(
  'publish with a processing video shows blockers; clicking one scrolls to it',
  { tag: '@local' },
  async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    const calls = await mockApi(page, boardCourse());
    await open(page);
    await expect(
      page.getByText('Publication possible quand tout est prêt · 3 points'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Publier', exact: true }).click();
    const publish = page.getByRole('menuitem', { name: /Publier/ });
    await expect(publish).toHaveAttribute('aria-disabled', 'true');
    await expect(publish).toContainText('3 points à régler avant');
    await expect(publish).toBeFocused();
    await page.keyboard.press('Enter');
    expect(calls.filter((c) => c.path.endsWith('/publish'))).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);

    await page.getByRole('link', { name: '« INNER JOIN » a échoué : renvoyez le fichier' }).click();
    const row = page.locator('#video-v4');
    await expect(row).toBeFocused();
    await expect(row).toBeInViewport();
    await page.getByRole('link', { name: '« Trier avec ORDER BY » est en traitement' }).click();
    await expect(page.locator('#video-v3')).toBeFocused();
  },
);

test(
  'a server refusal to publish is shown and the tree reloads',
  { tag: '@local' },
  async ({ page }) => {
    let gets = 0;
    await mockApi(page, readyCourse(), (route, call) => {
      if (call.method === 'GET' && call.path === `/courses/${COURSE}`) gets += 1;
      if (call.path.endsWith('/publish')) {
        return route.fulfill(
          problem(409, 'course_not_publishable', {
            blockers: [{ reason: 'video_not_ready', chapterId: 'ch1', videoId: 'v1' }],
          }),
        );
      }
      return undefined;
    });
    await open(page);
    await page.getByRole('button', { name: 'Publier', exact: true }).click();
    await page.getByRole('menuitem', { name: /Publier/ }).click();
    await expect(page.getByText('Publication impossible')).toBeVisible();
    await expect.poll(() => gets).toBeGreaterThan(1);
  },
);

test('publish, then archive with a confirmation', { tag: '@local' }, async ({ page }) => {
  await mockApi(page, readyCourse());
  await open(page);
  await page.getByRole('button', { name: 'Publier', exact: true }).click();
  await expect(page.getByRole('menuitem', { name: /Publier/ })).toContainText(
    'Visible dans le catalogue',
  );
  await page.getByRole('menuitem', { name: /Publier/ }).click();
  await expect(page.getByText('Formation publiée', { exact: true })).toBeVisible();
  await expect(page.getByText('Formation publiée : vos modifications sont visibles')).toBeVisible();
  await page.getByRole('button', { name: 'Actions', exact: true }).click();
  await page.getByRole('menuitem', { name: /Archiver/ }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Archiver « Introduction à SQL » ?' });
  await expect(dialog).toContainText('Les inscrits peuvent la terminer');
  await dialog.getByRole('button', { name: 'Archiver' }).click();
  await expect(page.getByText('Archivée', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Actions', exact: true }).click();
  await expect(page.getByRole('menuitem', { name: /Republier/ })).toBeVisible();
});

test(
  'delete says progress is kept, then goes back to the list',
  { tag: '@local' },
  async ({ page }) => {
    const calls = await mockApi(page, boardCourse());
    await open(page);
    await page.getByRole('button', { name: 'Publier', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Supprimer la formation…' }).click();
    const dialog = page.getByRole('alertdialog', { name: 'Supprimer « Introduction à SQL » ?' });
    await expect(dialog).toContainText(
      'La progression et les tentatives des apprenants sont conservées.',
    );
    await dialog.getByRole('button', { name: 'Supprimer' }).click();
    await expect(page).toHaveURL(/\/admin$/);
    expect(calls.some((c) => c.method === 'DELETE' && c.path === `/courses/${COURSE}`)).toBe(true);
  },
);

test('drag a chapter, reload: order persisted', { tag: '@local' }, async ({ page }) => {
  // Both chapters on screen, so the mouse can reach the handles.
  await page.setViewportSize({ width: 1280, height: 1400 });
  const calls = await mockApi(page, boardCourse());
  await open(page);
  const from = (await page.getByRole('button', { name: 'Déplacer le chapitre 2' }).boundingBox())!;
  const to = (await page.locator('#chapter-ch1').boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, from.y - 10, { steps: 4 });
  await page.mouse.move(from.x + from.width / 2, to.y + 10, { steps: 20 });
  await page.mouse.up();
  await expect
    .poll(() => calls.find((c) => c.path.endsWith('/chapter-order'))?.body)
    .toEqual({ chapterIds: ['ch2', 'ch1'] });
  await page.reload();
  await expect(page.locator('main section h3').first()).toHaveText('Chapitre 1 · Jointures');
  expect(await chapterTitles(page)).toEqual([
    'Chapitre 1 · Jointures',
    'Chapitre 2 · Premières requêtes',
  ]);
});

test('keyboard reorder: space, arrows, space', { tag: '@local' }, async ({ page }) => {
  const calls = await mockApi(page, boardCourse());
  await open(page);
  const handle = await keyboardDrag(page, 'Déplacer « SELECT et FROM »', '« Filtrer avec WHERE »');
  await expect
    .poll(() => calls.find((c) => c.path.endsWith('/video-order')))
    .toEqual({
      method: 'PUT',
      path: '/chapters/ch1/video-order',
      body: { videoIds: ['v2', 'v1', 'v3'] },
    });
  expect(await videoTitles(page, 0)).toEqual([
    'Filtrer avec WHERE',
    'SELECT et FROM',
    'Trier avec ORDER BY',
  ]);
  await expect(handle).toBeFocused();
});

test(
  'keyboard moves a video into the next chapter with its quiz',
  { tag: '@local' },
  async ({ page }) => {
    const calls = await mockApi(page, boardCourse());
    await open(page);
    await keyboardDrag(page, 'Déplacer « Trier avec ORDER BY »', '« INNER JOIN »');
    await expect
      .poll(() => calls.find((c) => c.path.endsWith('/video-order'))?.path)
      .toBe('/chapters/ch2/video-order');
    const sent = calls.find((c) => c.path.endsWith('/video-order'))?.body as { videoIds: string[] };
    expect([...sent.videoIds].sort()).toEqual(['v3', 'v4']);
    await expect(page.locator('#chapter-ch2')).toContainText('Trier avec ORDER BY');
    await expect(page.locator('#chapter-ch1')).toContainText('2 vidéos · 1 quiz');
  },
);

test('reorder failure rolls back with a toast', { tag: '@local' }, async ({ page }) => {
  await mockApi(page, boardCourse(), (route, call) =>
    call.path.endsWith('/video-order') ? route.fulfill(problem(422, 'order_mismatch')) : undefined,
  );
  await open(page);
  await keyboardDrag(page, 'Déplacer « SELECT et FROM »', '« Filtrer avec WHERE »');
  await expect(page.getByText('Ordre non enregistré')).toBeVisible();
  await expect
    .poll(() => videoTitles(page, 0))
    .toEqual(['SELECT et FROM', 'Filtrer avec WHERE', 'Trier avec ORDER BY']);
});

test('inline rename: Enter saves, Escape cancels', { tag: '@local' }, async ({ page }) => {
  const calls = await mockApi(page, boardCourse());
  await open(page);
  await page.getByRole('button', { name: 'Renommer le chapitre 2' }).click();
  const field = page.getByRole('textbox', { name: 'Titre du chapitre' });
  await expect(field).toBeFocused();
  await expect(page.getByText('Entrée pour valider · Échap pour annuler')).toBeVisible();
  await field.fill('Jointures internes');
  await field.press('Enter');
  await expect(page.locator('#chapter-ch2 h3')).toHaveText('Chapitre 2 · Jointures internes');
  await expect(page.getByRole('button', { name: 'Renommer le chapitre 2' })).toBeFocused();
  expect(calls.filter((c) => c.method === 'PATCH')).toEqual([
    { method: 'PATCH', path: '/chapters/ch2', body: { title: 'Jointures internes' } },
  ]);

  await page.getByRole('button', { name: 'Actions de « INNER JOIN »' }).click();
  await page.getByRole('menuitem', { name: 'Renommer' }).click();
  await page.getByRole('textbox', { name: 'Titre de la vidéo' }).fill('Autre');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('textbox', { name: 'Titre de la vidéo' })).toHaveCount(0);
  expect(calls.filter((c) => c.method === 'PATCH')).toHaveLength(1);
});

test('chapter delete confirms and keeps progress', { tag: '@local' }, async ({ page }) => {
  const calls = await mockApi(page, boardCourse());
  await open(page);
  await page.getByRole('button', { name: 'Actions du chapitre 2' }).click();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('alertdialog', { name: 'Supprimer le chapitre « Jointures » ?' });
  await expect(dialog).toContainText(
    'La progression et les tentatives des apprenants sont conservées.',
  );
  await dialog.getByRole('button', { name: 'Supprimer' }).click();
  await expect(page.getByText('Chapitre supprimé')).toBeVisible();
  expect(calls.some((c) => c.method === 'DELETE' && c.path === '/chapters/ch2')).toBe(true);
});

test(
  'settings drawer: unsaved changes ask before closing, then save',
  { tag: '@local' },
  async ({ page }) => {
    const calls = await mockApi(page, boardCourse());
    await open(page);
    await page.getByRole('button', { name: 'Paramètres : description, couverture' }).click();
    const drawer = page.getByRole('dialog', { name: 'Paramètres de la formation' });
    await expect(drawer.getByLabel('Description')).toHaveValue(/SELECT, WHERE/);
    await expect(drawer.getByText('Aperçu · couverture générée')).toBeVisible();
    await drawer.getByLabel('Titre').fill('SQL pour débuter');
    await expect(drawer.getByText('Modifications non enregistrées')).toBeVisible();
    await page.keyboard.press('Escape');
    const confirm = page.getByRole('alertdialog', { name: 'Fermer sans enregistrer ?' });
    await expect(confirm).toBeVisible();
    await confirm.getByRole('button', { name: "Continuer l'édition" }).click();
    await expect(drawer.getByLabel('Titre')).toHaveValue('SQL pour débuter');
    await drawer.getByLabel('Description').fill('');
    await drawer.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(drawer.getByText('La description est obligatoire.')).toBeVisible();
    await drawer.getByLabel('Description').fill('Les bases du SQL.');
    await drawer.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByText('Modifications enregistrées')).toBeVisible();
    await expect(drawer).toBeHidden();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('SQL pour débuter');
    expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({
      title: 'SQL pour débuter',
      description: 'Les bases du SQL.',
    });
  },
);

test('settings drawer shows server field errors', { tag: '@local' }, async ({ page }) => {
  await mockApi(page, boardCourse(), (route, call) =>
    call.method === 'PATCH'
      ? route.fulfill(
          problem(422, 'validation_failed', {
            errors: [{ path: 'body.title', message: 'Titre trop long' }],
          }),
        )
      : undefined,
  );
  await open(page);
  await page.getByRole('button', { name: 'Paramètres : description, couverture' }).click();
  await page.getByLabel('Titre').fill('Nouveau');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Titre trop long')).toBeVisible();
});

test(
  'empty course: one call to action, new chapter opens its rename',
  { tag: '@local' },
  async ({ page }) => {
    const course = { ...boardCourse(), chapters: [] };
    const calls = await mockApi(page, course);
    await open(page);
    await expect(
      page.getByText("Publication possible dès qu'il y a au moins une vidéo prête."),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Commencez par un chapitre' })).toBeVisible();
    await page.getByRole('button', { name: 'Chapitre', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Titre du chapitre' })).toBeFocused();
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ title: 'Nouveau chapitre' });
  },
);

test('a full course says why a chapter is refused', { tag: '@local' }, async ({ page }) => {
  const course = { ...boardCourse(), chapters: [] };
  await mockApi(page, course, (route, call) =>
    call.method === 'POST' ? route.fulfill(problem(409, 'limit_reached')) : undefined,
  );
  await open(page);
  await page.getByRole('button', { name: 'Chapitre', exact: true }).click();
  await expect(page.getByText('Limite atteinte')).toBeVisible();
});

test('not found, error and loading states', { tag: '@local' }, async ({ page }) => {
  await page.route('**/v1/me', (route) => route.fulfill({ json: admin }));
  await page.route('**/admin/v1/courses/missing', (route) =>
    route.fulfill(problem(404, 'course_not_found')),
  );
  await page.goto(`${base}admin/courses/missing`);
  await expect(page.getByRole('heading', { name: 'Formation introuvable' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Retour aux formations' })).toHaveAttribute(
    'href',
    '/admin',
  );

  let broken = true;
  await mockApi(page, boardCourse(), (route) =>
    broken ? route.fulfill(problem(503, 'service_unavailable')) : undefined,
  );
  await page.goto(`${base}admin/courses/${COURSE}`);
  await expect(page.getByRole('alert')).toContainText('Impossible de charger la formation.');
  broken = false;
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Introduction à SQL' })).toBeVisible();

  const slow = await page.context().newPage();
  await slow.route('**/v1/me', (route) => route.fulfill({ json: admin }));
  await slow.route('**/admin/v1/**', () => undefined);
  await slow.goto(`${base}admin/courses/${COURSE}`);
  await expect(slow.getByRole('status', { name: 'Chargement' })).toBeVisible();
});

for (const viewport of viewports) {
  test(`screenshots ${viewport.name}`, { tag: '@local' }, async ({ page }) => {
    await page.setViewportSize(viewport);
    await mockApi(page, boardCourse());
    await open(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      viewport.width,
    );
    const shot = (name: string, fullPage = true) =>
      page.screenshot({
        path: `${shots}/28-${name}-${viewport.name}.png`,
        fullPage,
        animations: 'disabled',
      });
    await shot('builder');
    await page.getByRole('button', { name: 'Publier', exact: true }).click();
    await shot('builder-menu', false);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Paramètres : description, couverture' }).click();
    await page.getByLabel('Titre').fill('Introduction à SQL · v2');
    await shot('settings', false);
  });
}

test('screenshots published and empty', { tag: '@local' }, async ({ page }) => {
  await mockApi(page, readyCourse('published'));
  await open(page);
  await page.screenshot({
    path: `${shots}/28-builder-published-desktop.png`,
    fullPage: true,
    animations: 'disabled',
  });
  const empty = await page.context().newPage();
  await mockApi(empty, { ...boardCourse(), chapters: [] });
  await open(empty);
  await empty.screenshot({
    path: `${shots}/28-builder-empty-desktop.png`,
    fullPage: true,
    animations: 'disabled',
  });
});
