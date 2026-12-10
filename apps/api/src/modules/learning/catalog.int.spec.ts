import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, loginAs, type LoggedIn, type TestApp } from '../../../test/app.js';
import { expectContract, leakedFields } from '../../../test/contract.js';
import { factories, type Factories } from '../../../test/factories.js';
import { expectProblem } from '../../../test/problem.js';

// Tests the catalogue: GET /v1/courses (catalog.service.ts).
// Integration test: it starts the real API with a real database, Valkey and MinIO (in Docker, see createTestApp).
// It calls the API like a browser and checks the answer. Docker must be running.
// "@critical" at the end of a test name: this test also runs in CI on every push (pnpm test:critical).

describe('learner catalogue', () => {
  let t: TestApp;
  let f: Factories;
  let learner: LoggedIn;

  // Before all tests: start a test API, make the test-data helper `f` (factories),
  // and log in as a learner. After all tests: stop the test API.
  beforeAll(async () => {
    t = await createTestApp();
    f = factories(t.db);
    learner = await loginAs(t, 'learner');
  });

  afterAll(() => t.close());

  // Dated far ahead so they are the newest published courses of the whole test run.
  const newest = async () => {
    const older = await f.courseTree({
      title: 'Older',
      publishedAt: new Date('2999-01-01T00:00:00Z'),
    });
    const newer = await f.courseTree({
      title: 'Newer',
      publishedAt: new Date('2999-01-02T00:00:00Z'),
      coverKey: 'courses/any/cover/cover.png',
    });
    return { older, newer };
  };

  it('lists published courses newest first, one page at a time with a cursor', async () => {
    const { older, newer } = await newest();
    await f.enrollment(learner.user.id, newer.course.id);

    const first = expectContract(
      await learner.agent.get('/v1/courses?limit=1'),
      'learnerListCatalogue',
    );
    expect(first.items.map((c) => c.id)).toEqual([newer.course.id]);
    expect(first.items[0]).toMatchObject({
      title: 'Newer',
      chapterCount: 1,
      videoCount: 1,
      totalDurationSeconds: 60,
      enrolled: true,
      progressPercent: 0,
    });
    expect(first.items[0]?.coverUrl).toMatch(/^http/);
    expect(first.nextCursor).not.toBeNull();

    const second = expectContract(
      await learner.agent.get(`/v1/courses?limit=1&cursor=${first.nextCursor}`),
      'learnerListCatalogue',
    );
    expect(second.items.map((c) => c.id)).toEqual([older.course.id]);
    expect(second.items[0]).toMatchObject({
      enrolled: false,
      progressPercent: null,
      coverUrl: null,
    });
  });

  it('never lists draft, archived or deleted courses', async () => {
    const publishedAt = new Date('2999-02-01T00:00:00Z');
    const hidden = [
      await f.course({ status: 'draft', publishedAt }),
      await f.course({ status: 'archived', publishedAt }),
      await f.course({ publishedAt, deletedAt: new Date() }),
    ];
    for (const course of hidden) await f.enrollment(learner.user.id, course.id);
    const page = expectContract(
      await learner.agent.get('/v1/courses?limit=100'),
      'learnerListCatalogue',
    );
    const ids = page.items.map((c) => c.id);
    for (const course of hidden) expect(ids).not.toContain(course.id);
  });

  it('never sends correct answers or storage keys @critical', async () => {
    await newest();
    const res = await learner.agent.get('/v1/courses?limit=100');
    expectContract(res, 'learnerListCatalogue');
    expect(leakedFields(res.body)).toEqual([]);
  });

  it.each(['limit=0', 'limit=101', 'cursor=tampered'])('refuses ?%s with 422', async (query) => {
    expectProblem(await learner.agent.get(`/v1/courses?${query}`), 'validation_failed');
  });
});
