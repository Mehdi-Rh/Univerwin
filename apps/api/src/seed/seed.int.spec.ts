import { join } from 'node:path';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../../test/app.js';
import { expectContract } from '../../test/contract.js';
import { startFfprobe, type TestFfprobe } from '../../test/ffprobe.js';
import { expectProblem } from '../../test/problem.js';
import type { Database } from '../shared/db/db.js';
import { Storage } from '../shared/storage/storage.js';
import { seed } from './seed.js';
import { SEED_COURSES, SEED_USERS } from './story.js';

const mediaDir = join(import.meta.dirname, '../../../../seed/media');
const emails = SEED_USERS.map((u) => u.email);
const titles = SEED_COURSES.map((c) => c.title);

// Rows that belong to the seed story only: the test DB is shared with other files running at the same time.
async function seedCounts(db: Database): Promise<Record<string, number>> {
  const users = db.selectFrom('users').select('id').where('email', 'in', emails);
  const courses = db.selectFrom('courses').select('id').where('title', 'in', titles);
  const chapters = db.selectFrom('chapters').select('id').where('courseId', 'in', courses);
  const quizzes = db.selectFrom('quizzes').select('id').where('chapterId', 'in', chapters);
  const questions = db.selectFrom('questions').select('id').where('quizId', 'in', quizzes);
  const enrollments = db.selectFrom('enrollments').select('id').where('userId', 'in', users);
  const count = async (query: { execute: () => Promise<unknown[]> }) =>
    (await query.execute()).length;
  return {
    users: await count(users),
    courses: await count(courses),
    chapters: await count(chapters),
    videos: await count(db.selectFrom('videos').select('id').where('chapterId', 'in', chapters)),
    quizzes: await count(quizzes),
    questions: await count(questions),
    options: await count(
      db.selectFrom('options').select('id').where('questionId', 'in', questions),
    ),
    enrollments: await count(enrollments),
    progress: await count(
      db.selectFrom('videoProgress').select('id').where('enrollmentId', 'in', enrollments),
    ),
    attempts: await count(
      db.selectFrom('quizAttempts').select('id').where('enrollmentId', 'in', enrollments),
    ),
    certificates: await count(
      db.selectFrom('certificates').select('id').where('enrollmentId', 'in', enrollments),
    ),
  };
}

describe('seed', () => {
  let t: TestApp;
  let ffprobe: TestFfprobe;
  let results: string[];
  let counts: Record<string, number>[];

  const login = async (key: string): Promise<TestAgent> => {
    const user = SEED_USERS.find((u) => u.key === key);
    const agent = request.agent(t.server);
    const res = await agent
      .post('/v1/auth/login')
      .send({ email: user?.email, password: user?.password });
    expect(res.status).toBe(200);
    return agent;
  };
  const courseId = async (key: string) => {
    const title = SEED_COURSES.find((c) => c.key === key)?.title ?? '';
    const row = await t.db
      .selectFrom('courses')
      .select('id')
      .where('title', '=', title)
      .executeTakeFirstOrThrow();
    return row.id;
  };

  beforeAll(async () => {
    [t, ffprobe] = await Promise.all([createTestApp(), startFfprobe()]);
    const run = () =>
      seed({
        db: t.db,
        storage: t.app.get(Storage),
        ffprobe: ffprobe.run,
        mediaDir,
        now: t.clock.now(),
      });
    results = [await run()];
    counts = [await seedCounts(t.db)];
    results.push(await run());
    counts.push(await seedCounts(t.db));
  }, 180_000);

  afterAll(async () => {
    await Promise.all([t.close(), ffprobe.stop()]);
  });

  it('leaves the same rows when it runs twice', () => {
    expect(results).toEqual(['seeded', 'skipped']);
    expect(counts[1]).toEqual(counts[0]);
    expect(counts[0]).toMatchObject({ users: 4, courses: 3, chapters: 6, videos: 8, quizzes: 7 });
    expect(counts[0]?.certificates).toBe(1);
  });

  it('gives Yacine exactly one certificate and shows Sara 62 % on Python', async () => {
    const certificates = await t.db
      .selectFrom('certificates')
      .innerJoin('enrollments', 'enrollments.id', 'certificates.enrollmentId')
      .innerJoin('users', 'users.id', 'enrollments.userId')
      .select('users.email')
      .where('users.email', 'in', emails)
      .execute();
    expect(certificates).toEqual([{ email: 'yacine@univerwin.dz' }]);

    const res = await (await login('sara')).get('/v1/me/courses');
    const body = expectContract(res, 'learnerListMyCourses');
    const byTitle = Object.fromEntries(body.items.map((c) => [c.title, c.progressPercent]));
    expect(byTitle).toEqual({ 'Python débutant': 62, 'Sécurité des données': 25 });
  });

  it('shows Lina 25 % on Python and leaves Sécurité des données to start', async () => {
    const lina = await login('lina');
    const mine = expectContract(await lina.get('/v1/me/courses'), 'learnerListMyCourses');
    expect(mine.items.map((c) => [c.title, c.progressPercent])).toEqual([['Python débutant', 25]]);
    const security = await lina.get(`/v1/courses/${await courseId('security')}`);
    expect(expectContract(security, 'learnerGetCourse').enrolled).toBe(false);
  });

  it('hides the draft from learners and shows it to the admin', async () => {
    const draftId = await courseId('git');
    expectProblem(await (await login('lina')).get(`/v1/courses/${draftId}`), 'course_not_found');
    const res = await (await login('amel')).get(`/admin/v1/courses/${draftId}`);
    expect(expectContract(res, 'adminGetCourse').status).toBe('draft');
  });

  it('plays every seeded video through a signed URL', async () => {
    const admin = await login('amel');
    const videos = await t.db
      .selectFrom('videos')
      .innerJoin('chapters', 'chapters.id', 'videos.chapterId')
      .innerJoin('courses', 'courses.id', 'chapters.courseId')
      .select(['videos.id', 'videos.sizeBytes', 'videos.status'])
      .where('courses.title', 'in', titles)
      .execute();
    expect(videos).toHaveLength(8);
    for (const video of videos) {
      expect(video.status).toBe('ready');
      const preview = expectContract(
        await admin.get(`/admin/v1/videos/${video.id}/preview`),
        'adminGetVideoPreview',
      );
      const file = await fetch(preview.url);
      expect(file.status).toBe(200);
      expect(file.headers.get('content-type')).toBe('video/mp4');
      expect((await file.arrayBuffer()).byteLength).toBe(video.sizeBytes);
    }
  });
});
