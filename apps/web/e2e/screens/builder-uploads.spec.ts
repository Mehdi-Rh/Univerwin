import { expect, test, type Locator, type Page, type Route } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const shots = path.resolve(webRoot, '../../docs/for-ai/design/screens');

let server: ViteDevServer;
let base: string;

test.beforeAll(async () => {
  server = await createServer({ root: webRoot, logLevel: 'error', server: { port: 5209 } });
  await server.listen();
  base = server.resolvedUrls?.local[0] ?? 'http://localhost:5209/';
});
test.afterAll(async () => server.close());

const MB = 1024 * 1024;
const admin = { id: 'a', name: 'Amel Haddad', email: 'amel@univerwin.dz', role: 'admin' };
const COURSE = 'course-1';
const cover =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="%234f46e5"/></svg>';

type Video = {
  id: string;
  chapterId: string;
  title: string;
  status: string;
  durationSeconds: number | null;
  sizeBytes: number | null;
  failureReason: string | null;
};

const video = (id: string, chapterId: string, title: string, status = 'ready'): Video => ({
  id,
  chapterId,
  title,
  status,
  durationSeconds: status === 'ready' ? 312 : null,
  sizeBytes: null,
  failureReason: status === 'failed' ? 'The file is not a readable video.' : null,
});

const boardCourse = () => ({
  id: COURSE,
  title: 'Introduction à SQL',
  description: 'Lire et filtrer des données avec SELECT, WHERE et les jointures.',
  status: 'draft',
  coverKey: null as string | null,
  coverUrl: null as string | null,
  publishedAt: null,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  chapters: [
    {
      id: 'ch1',
      title: 'Premières requêtes',
      videos: [video('v1', 'ch1', 'SELECT et FROM')],
      quizzes: [],
    },
    {
      id: 'ch2',
      title: 'Jointures',
      videos: [video('v4', 'ch2', 'INNER JOIN', 'failed')],
      quizzes: [],
    },
  ],
});

type Course = ReturnType<typeof boardCourse>;

const problem = (status: number, code: string) => ({
  status,
  contentType: 'application/problem+json',
  body: JSON.stringify({ type: 'about:blank', title: 'x', status, code }),
});

type Call = { method: string; path: string; body: unknown; type?: string };
type Override = (route: Route, call: Call) => Promise<void> | undefined;

/** In-memory API + storage. A processed video turns ready on the second GET after complete. */
async function mockApi(page: Page, course: Course, override?: Override) {
  const calls: Call[] = [];
  const processing = new Map<string, number>();
  let hold: Promise<void> = Promise.resolve();
  const videos = () => course.chapters.flatMap((c) => c.videos);

  await page.route('**/v1/me', (route) => route.fulfill({ json: admin }));
  await page.route('**/storage/**', async (route) => {
    const request = route.request();
    calls.push({
      method: request.method(),
      path: new URL(request.url()).pathname,
      body: request.postDataBuffer()?.length,
      type: (await request.headerValue('content-type')) ?? undefined,
    });
    const handled = override?.(route, calls.at(-1)!);
    if (handled) return handled;
    await hold;
    return route.fulfill({ status: 200 });
  });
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
    const body = call.body as { title: string; coverKey: string };
    if (call.method === 'GET' && kind === 'courses' && id === COURSE) {
      for (const [videoId, gets] of processing) {
        const target = videos().find((v) => v.id === videoId)!;
        if (gets >= 1) {
          Object.assign(target, { status: 'ready', durationSeconds: 95, failureReason: null });
          processing.delete(videoId);
        } else processing.set(videoId, gets + 1);
      }
      return route.fulfill({ json: course });
    }
    const uploadUrl = `${base}storage/videos/${id}/u.mp4`;
    if (call.method === 'POST' && action === 'videos') {
      const created = video(`new${videos().length}`, id!, body.title, 'uploading');
      course.chapters.find((c) => c.id === id)!.videos.push(created);
      return route.fulfill({
        status: 201,
        json: {
          video: created,
          uploadUrl: `${base}storage/videos/${created.id}/u.mp4`,
          expiresAt: '2026-12-09T23:00:00Z',
        },
      });
    }
    if (action === 'upload-url') {
      videos().find((v) => v.id === id)!.status = 'uploading';
      return route.fulfill({ json: { uploadUrl, expiresAt: '2026-12-09T23:00:00Z' } });
    }
    if (action === 'upload-complete') {
      const target = videos().find((v) => v.id === id)!;
      target.status = 'processing';
      processing.set(target.id, 0);
      return route.fulfill({ json: target });
    }
    if (action === 'cover-upload') {
      return route.fulfill({
        json: {
          uploadUrl: `${base}storage/courses/${COURSE}/cover/c.png`,
          expiresAt: '2026-12-09T23:00:00Z',
          key: `courses/${COURSE}/cover/c.png`,
        },
      });
    }
    if (call.method === 'PATCH' && kind === 'courses') {
      course.coverKey = body.coverKey;
      course.coverUrl = cover;
      return route.fulfill({ json: course });
    }
    return route.fulfill({
      json: {
        items: [],
        nextCursor: null,
        summary: { learners: 0, active7d: 0, avgCompletion: null, avgScore: null },
      },
    });
  });

  /** Keeps every storage PUT open until the returned function is called. */
  const holdUploads = () => {
    let release = () => undefined as void;
    hold = new Promise((resolve) => (release = resolve));
    return () => release();
  };
  return { calls, holdUploads };
}

const writes = (calls: Call[]) => calls.filter((c) => c.method !== 'GET');

type FakeFile = { name: string; type: string; size?: number };

/** Drops files the way a browser does (dragover then drop, with a DataTransfer). */
async function dropFiles(page: Page, target: Locator, files: FakeFile[]) {
  const dataTransfer = await page.evaluateHandle((list) => {
    const transfer = new DataTransfer();
    for (const { name, type, size } of list) {
      const file = new File([new Uint8Array(size ?? 2048)], name, { type });
      transfer.items.add(file);
    }
    return transfer;
  }, files);
  await target.dispatchEvent('dragover', { dataTransfer });
  await target.dispatchEvent('drop', { dataTransfer });
}

const chapter = (page: Page, n: number) => page.locator('main section').nth(n);
const mp4 = (name: string, size = 2048) => ({
  name,
  mimeType: 'video/mp4',
  buffer: Buffer.alloc(size),
});

async function open(page: Page) {
  await page.goto(`${base}admin/courses/${COURSE}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Introduction à SQL' })).toBeVisible();
}

test(
  'drop one MP4: one row, one bar, then "Prête" with a duration',
  { tag: '@local' },
  async ({ page }) => {
    const { calls, holdUploads } = await mockApi(page, boardCourse());
    await open(page);
    const release = holdUploads();
    await dropFiles(page, chapter(page, 0), [
      { name: 'les_jointures-LEFT.mp4', type: 'video/mp4' },
    ]);

    const row = page.locator('li[id^="video-new"]');
    await expect(row).toHaveCount(1);
    await expect(row).toContainText('les jointures LEFT');
    await expect(row.locator('[aria-live="polite"]')).toHaveCount(1);
    await expect(page.locator('li [aria-live="polite"]')).toHaveCount(1);
    await expect(row.getByText(/^\d+ %$/)).toBeVisible();
    release();

    await expect(row.getByText('Prête', { exact: true })).toBeVisible({ timeout: 8000 });
    await expect(row.getByText('1:35')).toBeVisible();
    await expect(row.locator('[aria-live="polite"]')).toHaveCount(0);
    expect(writes(calls)).toEqual([
      { method: 'POST', path: '/chapters/ch1/videos', body: { title: 'les jointures LEFT' } },
      { method: 'PUT', path: '/storage/videos/new2/u.mp4', body: 2048, type: 'video/mp4' },
      { method: 'POST', path: '/videos/new2/upload-complete', body: null },
    ]);
    // P-03: the tree was refetched while the video was processing.
    expect(
      calls.filter((c) => c.method === 'GET' && c.path === `/courses/${COURSE}`).length,
    ).toBeGreaterThan(2);
  },
);

const refusals = [
  {
    file: { name: 'clip.mov', type: 'video/quicktime' },
    detail: 'Seuls les fichiers MP4 sont acceptés.',
  },
  {
    file: { name: 'big.mp4', type: 'video/mp4', size: 600 * MB },
    detail: 'Fichier trop lourd : 500 Mo maximum.',
  },
];
for (const { file, detail } of refusals) {
  test(`${file.name} is refused before any request`, { tag: '@local' }, async ({ page }) => {
    const { calls } = await mockApi(page, boardCourse());
    await open(page);
    await dropFiles(page, chapter(page, 0), [file]);
    await expect(page.getByText('Fichier refusé')).toBeVisible();
    await expect(page.getByText(detail)).toBeVisible();
    expect(writes(calls)).toEqual([]);
    await expect(page.locator('li[id^="video-"]')).toHaveCount(2);
  });
}

test('two files at once are refused (single-file flow)', { tag: '@local' }, async ({ page }) => {
  const { calls } = await mockApi(page, boardCourse());
  await open(page);
  await dropFiles(page, chapter(page, 1), [
    { name: 'a.mp4', type: 'video/mp4' },
    { name: 'b.mp4', type: 'video/mp4' },
  ]);
  await expect(page.getByText('Un seul fichier à la fois')).toBeVisible();
  expect(writes(calls)).toEqual([]);
});

test(
  'keyboard: the chapter button opens the file picker and uploads',
  { tag: '@local' },
  async ({ page }) => {
    const { calls } = await mockApi(page, boardCourse());
    await open(page);
    const button = chapter(page, 1).getByRole('button', { name: 'Vidéos (glisser des MP4)' });
    await page.getByRole('button', { name: 'Actions de « INNER JOIN »' }).focus();
    await page.keyboard.press('Tab');
    await expect(button).toBeFocused();
    const chooser = page.waitForEvent('filechooser');
    await page.keyboard.press('Enter');
    await (await chooser).setFiles(mp4('Jointure externe.mp4'));
    await expect(page.getByText('Jointure externe', { exact: true })).toBeVisible();
    await expect(page.locator('#video-new2').getByText('Prête', { exact: true })).toBeVisible({
      timeout: 8000,
    });
    expect(writes(calls).map((c) => `${c.method} ${c.path}`)).toEqual([
      'POST /chapters/ch2/videos',
      'PUT /storage/videos/new2/u.mp4',
      'POST /videos/new2/upload-complete',
    ]);
  },
);

test('a failed video shows its reason and re-uploads', { tag: '@local' }, async ({ page }) => {
  const course = boardCourse();
  course.chapters[0]!.videos.push(video('v2', 'ch1', 'Filtrer avec WHERE', 'uploading'));
  const { calls } = await mockApi(page, course);
  await open(page);
  const failed = page.locator('#video-v4');
  await expect(failed.getByText('Fichier illisible (pas une vidéo H.264)')).toBeVisible();
  await expect(failed.getByText('Échec', { exact: true })).toBeVisible();
  // An upload that stopped (page closed mid-way) can be sent again too.
  await expect(page.locator('#video-v2').getByText('Envoi interrompu')).toBeVisible();

  const chooser = page.waitForEvent('filechooser');
  await failed.getByRole('button', { name: 'Renvoyer le fichier' }).click();
  await (await chooser).setFiles(mp4('inner-join.mp4'));
  await expect(failed.getByText('Prête', { exact: true })).toBeVisible({ timeout: 8000 });
  await expect(failed.getByText('1:35')).toBeVisible();
  await expect(failed.getByText('Fichier illisible (pas une vidéo H.264)')).toHaveCount(0);
  expect(writes(calls).map((c) => `${c.method} ${c.path}`)).toEqual([
    'POST /videos/v4/upload-url',
    'PUT /storage/videos/v4/u.mp4',
    'POST /videos/v4/upload-complete',
  ]);
});

const failures = [
  {
    step: 'create',
    match: '/chapters/ch1/videos',
    code: 'validation_failed',
    status: 422,
    title: 'Certains champs sont invalides',
  },
  { step: 'storage', match: '/storage/', code: '', status: 403, title: 'Fichier introuvable' },
  {
    step: 'complete',
    match: '/upload-complete',
    code: 'upload_missing',
    status: 409,
    title: 'Fichier introuvable',
  },
];
for (const { step, match, code, status, title } of failures) {
  test(`upload error at ${step} shows "${title}"`, { tag: '@local' }, async ({ page }) => {
    await mockApi(page, boardCourse(), (route, call) =>
      call.path.includes(match) && call.method !== 'GET'
        ? route.fulfill(code ? problem(status, code) : { status })
        : undefined,
    );
    await open(page);
    await dropFiles(page, chapter(page, 0), [{ name: 'clip.mp4', type: 'video/mp4' }]);
    await expect(page.getByText(title)).toBeVisible();
    await expect(page.locator('li [aria-live="polite"]')).toHaveCount(0);
  });
}

test(
  're-upload of a video that became ready: "Vidéo déjà prête"',
  { tag: '@local' },
  async ({ page }) => {
    const { calls } = await mockApi(page, boardCourse(), (route, call) =>
      call.path.endsWith('/upload-url')
        ? route.fulfill(problem(409, 'video_not_replaceable'))
        : undefined,
    );
    await open(page);
    const chooser = page.waitForEvent('filechooser');
    await page.locator('#video-v4').getByRole('button', { name: 'Renvoyer le fichier' }).click();
    await (await chooser).setFiles(mp4('again.mp4'));
    await expect(page.getByText('Vidéo déjà prête')).toBeVisible();
    expect(calls.some((c) => c.method === 'PUT')).toBe(false);
  },
);

async function openSettings(page: Page) {
  await page.getByRole('button', { name: 'Paramètres : description, couverture' }).click();
  return page.getByRole('dialog', { name: 'Paramètres de la formation' });
}

test('cover upload in the settings drawer', { tag: '@local' }, async ({ page }) => {
  const { calls, holdUploads } = await mockApi(page, boardCourse());
  await open(page);
  const drawer = await openSettings(page);
  await expect(drawer.getByText('JPG, PNG ou WebP · 5 Mo max')).toBeVisible();

  let chooser = page.waitForEvent('filechooser');
  await drawer.getByRole('button', { name: 'Choisir une image' }).click();
  await (
    await chooser
  ).setFiles({ name: 'anim.gif', mimeType: 'image/gif', buffer: Buffer.alloc(10) });
  await expect(page.getByText('Formats acceptés : JPG, PNG ou WebP.')).toBeVisible();
  expect(writes(calls)).toEqual([]);

  const release = holdUploads();
  chooser = page.waitForEvent('filechooser');
  await drawer.getByRole('button', { name: 'Choisir une image' }).click();
  await (
    await chooser
  ).setFiles({ name: 'sql-cover.png', mimeType: 'image/png', buffer: Buffer.alloc(4096) });
  const box = drawer.locator('[aria-live="polite"]');
  await expect(box).toContainText('sql-cover.png');
  await expect(box).toContainText('%');
  release();
  await expect(page.getByText('Couverture mise à jour')).toBeVisible();
  await expect(drawer.getByRole('button', { name: 'Changer la couverture' })).toBeVisible();
  await expect(drawer.getByText('Aperçu · couverture générée')).toHaveCount(0);
  expect(writes(calls)).toEqual([
    { method: 'POST', path: `/courses/${COURSE}/cover-upload`, body: { contentType: 'image/png' } },
    {
      method: 'PUT',
      path: `/storage/courses/${COURSE}/cover/c.png`,
      body: 4096,
      type: 'image/png',
    },
    {
      method: 'PATCH',
      path: `/courses/${COURSE}`,
      body: { coverKey: `courses/${COURSE}/cover/c.png` },
    },
  ]);
});

const viewports = [
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'mobile', width: 375, height: 812 },
] as const;

for (const viewport of viewports) {
  test(`screenshots ${viewport.name}`, { tag: '@local' }, async ({ page }) => {
    await page.setViewportSize(viewport);
    const course = boardCourse();
    course.chapters[0]!.videos.push(video('v3', 'ch1', 'Trier avec ORDER BY', 'processing'));
    const { holdUploads } = await mockApi(page, course);
    await open(page);
    const release = holdUploads();
    const chooser = page.waitForEvent('filechooser');
    await chapter(page, 0).getByRole('button', { name: 'Vidéos (glisser des MP4)' }).click();
    await (await chooser).setFiles(mp4('Filtrer avec WHERE.mp4', 3 * MB));
    await expect(page.locator('li [aria-live="polite"]')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      viewport.width,
    );
    await page.screenshot({
      path: `${shots}/29-builder-upload-${viewport.name}.png`,
      fullPage: true,
      animations: 'disabled',
    });
    release();
    await expect(page.locator('li [aria-live="polite"]')).toHaveCount(0);

    const drawer = await openSettings(page);
    const hold = holdUploads();
    const cover = page.waitForEvent('filechooser');
    await drawer.getByRole('button', { name: 'Choisir une image' }).click();
    await (
      await cover
    ).setFiles({ name: 'sql-cover.jpg', mimeType: 'image/jpeg', buffer: Buffer.alloc(2 * MB) });
    await expect(drawer.locator('[aria-live="polite"]')).toContainText('sql-cover.jpg');
    await page.screenshot({
      path: `${shots}/29-cover-upload-${viewport.name}.png`,
      animations: 'disabled',
    });
    hold();
  });
}
