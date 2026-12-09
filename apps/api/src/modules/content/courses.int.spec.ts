import type TestAgent from 'supertest/lib/agent.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, loginAs, type TestApp } from '../../../test/app.js';
import { expectContract } from '../../../test/contract.js';
import { factories, type Factories } from '../../../test/factories.js';
import { expectProblem } from '../../../test/problem.js';
import { putObject } from '../../../test/storage.js';
import { coverKeyPrefix } from './policies.js';

describe('admin courses', () => {
  let t: TestApp;
  let f: Factories;
  let admin: TestAgent;

  beforeAll(async () => {
    t = await createTestApp();
    f = factories(t.db);
    admin = (await loginAs(t, 'admin')).agent;
  });

  afterAll(async () => {
    await t.close();
  });

  const url = (courseId: string, action = '') => `/admin/v1/courses/${courseId}${action}`;
  const statusOf = async (courseId: string) =>
    (
      await t.db
        .selectFrom('courses')
        .select('status')
        .where('id', '=', courseId)
        .executeTakeFirstOrThrow()
    ).status;

  describe('create', () => {
    it('creates a draft course with no chapter', async () => {
      const res = await admin
        .post('/admin/v1/courses')
        .send({ title: 'Sécurité', description: 'Les bases.' });
      expect(res.status).toBe(201);
      const course = expectContract(res, 'adminCreateCourse');
      expect(course).toMatchObject({
        title: 'Sécurité',
        description: 'Les bases.',
        status: 'draft',
        publishedAt: null,
        coverKey: null,
        coverUrl: null,
        chapters: [],
      });
    });

    it('refuses an empty title with 422', async () => {
      const res = await admin.post('/admin/v1/courses').send({ title: '', description: 'x' });
      expect(res.status).toBe(422);
      const problem = expectProblem(res, 'validation_failed');
      expect(problem.errors?.map((e) => e.path)).toEqual(['body.title']);
    });
  });

  describe('get', () => {
    it('returns the full tree in order, with video status and correct options', async () => {
      const tree = await f.courseTree({
        chapters: [
          { videos: [{ quizzesAt: [30] }, { status: 'processing', durationSeconds: null }] },
          { videos: [{}], endQuiz: true },
        ],
      });
      const res = await admin.get(url(tree.course.id));
      const course = expectContract(res, 'adminGetCourse');
      const [first, second] = tree.chapters;
      expect(course.chapters.map((c) => c.id)).toEqual([first?.id, second?.id]);
      expect(course.chapters[0]?.videos.map((v) => [v.id, v.status])).toEqual([
        [first?.videos[0]?.id, 'ready'],
        [first?.videos[1]?.id, 'processing'],
      ]);
      expect(course.chapters[0]?.quizzes[0]).toMatchObject({
        placement: 'in_video',
        videoId: first?.videos[0]?.id,
        atSecond: 30,
      });
      expect(course.chapters[1]?.quizzes[0]?.placement).toBe('chapter_end');
      expect(course.chapters[1]?.quizzes[0]?.questions[0]?.options).toEqual([
        expect.objectContaining({ label: 'Right', isCorrect: true }),
        expect.objectContaining({ label: 'Wrong', isCorrect: false }),
      ]);
    });

    it('leaves soft-deleted children out of the tree', async () => {
      const tree = await f.courseTree({ chapters: [{ videos: [{}, {}] }, {}] });
      const [first, second] = tree.chapters;
      await t.db
        .updateTable('videos')
        .set({ deletedAt: new Date() })
        .where('id', '=', first?.videos[1]?.id ?? '')
        .execute();
      await t.db
        .updateTable('chapters')
        .set({ deletedAt: new Date() })
        .where('id', '=', second?.id ?? '')
        .execute();
      const course = expectContract(await admin.get(url(tree.course.id)), 'adminGetCourse');
      expect(course.chapters.map((c) => c.id)).toEqual([first?.id]);
      expect(course.chapters[0]?.videos.map((v) => v.id)).toEqual([first?.videos[0]?.id]);
    });

    it('answers 404 for an unknown course', async () => {
      const res = await admin.get(url('0193a000-0000-7000-8000-000000000000'));
      expect(res.status).toBe(404);
      expectProblem(res, 'course_not_found');
    });

    it('refuses a non-UUID id with 422', async () => {
      const res = await admin.get(url('not-a-uuid'));
      expect(res.status).toBe(422);
      const problem = expectProblem(res, 'validation_failed');
      expect(problem.errors?.map((e) => e.path)).toEqual(['path.courseId']);
    });
  });

  describe('update', () => {
    it('changes the title and keeps the rest', async () => {
      const course = await f.course({ description: 'Kept.' });
      const res = await admin.patch(url(course.id)).send({ title: 'Renamed' });
      expect(expectContract(res, 'adminUpdateCourse')).toMatchObject({
        title: 'Renamed',
        description: 'Kept.',
      });
    });

    it('sets an uploaded cover and answers a signed read URL', async () => {
      const course = await f.course();
      const key = `${coverKeyPrefix(course.id)}cover.png`;
      await putObject(key);
      const res = await admin.patch(url(course.id)).send({ coverKey: key });
      const updated = expectContract(res, 'adminUpdateCourse');
      expect(updated.coverKey).toBe(key);
      expect(updated.coverUrl).toContain(encodeURI(key));
      expect(updated.coverUrl).toContain('X-Amz-Signature=');
    });

    it("refuses another course's cover key with 422", async () => {
      const [course, other] = [await f.course(), await f.course()];
      const key = `${coverKeyPrefix(other.id)}cover.png`;
      await putObject(key);
      const res = await admin.patch(url(course.id)).send({ coverKey: key });
      expect(res.status).toBe(422);
      const problem = expectProblem(res, 'validation_failed');
      expect(problem.errors?.map((e) => e.path)).toEqual(['body.coverKey']);
    });

    it('refuses a cover key with no uploaded object with 409 upload_missing', async () => {
      const course = await f.course();
      const res = await admin
        .patch(url(course.id))
        .send({ coverKey: `${coverKeyPrefix(course.id)}never-uploaded.png` });
      expect(res.status).toBe(409);
      expectProblem(res, 'upload_missing');
      expect((await admin.get(url(course.id))).body).toMatchObject({ coverKey: null });
    });

    it('refuses an empty title with 422', async () => {
      const course = await f.course();
      const res = await admin.patch(url(course.id)).send({ title: '' });
      expect(res.status).toBe(422);
      expectProblem(res, 'validation_failed');
    });
  });

  describe('delete', () => {
    it('soft-deletes: 204, then 404, and the row stays', async () => {
      const course = await f.course();
      const res = await admin.delete(url(course.id));
      expect(res.status).toBe(204);
      expectContract(res, 'adminDeleteCourse');
      expectProblem(await admin.get(url(course.id)), 'course_not_found');
      const row = await t.db
        .selectFrom('courses')
        .select('deletedAt')
        .where('id', '=', course.id)
        .executeTakeFirstOrThrow();
      expect(row.deletedAt).toEqual(t.clock.now());
    });

    it('answers 404 the second time', async () => {
      const course = await f.course();
      await admin.delete(url(course.id));
      const res = await admin.delete(url(course.id));
      expect(res.status).toBe(404);
      expectProblem(res, 'course_not_found');
    });

    it('refuses a non-UUID id with 422', async () => {
      const res = await admin.delete(url('42'));
      expect(res.status).toBe(422);
      expectProblem(res, 'validation_failed');
    });
  });

  describe('publish', () => {
    it('publishes a draft whose videos are all ready', async () => {
      const { course } = await f.courseTree({ status: 'draft' });
      const res = await admin.post(url(course.id, '/publish'));
      expect(res.status).toBe(200);
      expect(expectContract(res, 'adminPublishCourse')).toMatchObject({
        status: 'published',
        publishedAt: t.clock.now().toISOString(),
      });
    });

    it('refuses a course with a processing video, names it, and keeps it draft @critical', async () => {
      const tree = await f.courseTree({
        status: 'draft',
        chapters: [{ videos: [{}, { status: 'processing', durationSeconds: null }] }],
      });
      const chapter = tree.chapters[0];
      const res = await admin.post(url(tree.course.id, '/publish'));
      expect(res.status).toBe(409);
      const problem = expectProblem(res, 'course_not_publishable');
      expect(problem.blockers).toEqual([
        { reason: 'video_not_ready', chapterId: chapter?.id, videoId: chapter?.videos[1]?.id },
      ]);
      expect(await statusOf(tree.course.id)).toBe('draft');
    });

    it('refuses an empty course @critical', async () => {
      const course = await f.course({ status: 'draft' });
      const res = await admin.post(url(course.id, '/publish'));
      expect(res.status).toBe(409);
      expect(expectProblem(res, 'course_not_publishable').blockers).toEqual([
        { reason: 'course_empty' },
      ]);
      expect(await statusOf(course.id)).toBe('draft');
    });

    it('refuses an empty chapter', async () => {
      const { course, chapters } = await f.courseTree({
        status: 'draft',
        chapters: [{}, { videos: [] }],
      });
      const res = await admin.post(url(course.id, '/publish'));
      expect(expectProblem(res, 'course_not_publishable').blockers).toEqual([
        { reason: 'chapter_empty', chapterId: chapters[1]?.id },
      ]);
    });

    it('ignores a deleted video that is not ready', async () => {
      const tree = await f.courseTree({
        status: 'draft',
        chapters: [{ videos: [{}, { status: 'failed', durationSeconds: null }] }],
      });
      await t.db
        .updateTable('videos')
        .set({ deletedAt: new Date() })
        .where('id', '=', tree.chapters[0]?.videos[1]?.id ?? '')
        .execute();
      const res = await admin.post(url(tree.course.id, '/publish'));
      expect(expectContract(res, 'adminPublishCourse').status).toBe('published');
    });

    it('re-publishes an archived course', async () => {
      const { course } = await f.courseTree({ status: 'archived' });
      const res = await admin.post(url(course.id, '/publish'));
      expect(expectContract(res, 'adminPublishCourse').status).toBe('published');
    });

    it('leaves an already published course as it is', async () => {
      const publishedAt = new Date('2026-11-01T08:00:00.000Z');
      const { course } = await f.courseTree({ publishedAt });
      const res = await admin.post(url(course.id, '/publish'));
      expect(expectContract(res, 'adminPublishCourse')).toMatchObject({
        status: 'published',
        publishedAt: publishedAt.toISOString(),
      });
    });

    it('answers 404 for a deleted course', async () => {
      const { course } = await f.courseTree({ status: 'draft', deletedAt: new Date() });
      expectProblem(await admin.post(url(course.id, '/publish')), 'course_not_found');
    });

    it('refuses a non-UUID id with 422', async () => {
      const res = await admin.post(url('nope', '/publish'));
      expect(res.status).toBe(422);
      expectProblem(res, 'validation_failed');
    });
  });

  describe('archive', () => {
    it('archives a published course', async () => {
      const course = await f.course();
      const res = await admin.post(url(course.id, '/archive'));
      expect(res.status).toBe(200);
      expect(expectContract(res, 'adminArchiveCourse').status).toBe('archived');
    });

    it('refuses a draft with 409 course_not_published', async () => {
      const course = await f.course({ status: 'draft' });
      const res = await admin.post(url(course.id, '/archive'));
      expect(res.status).toBe(409);
      expectProblem(res, 'course_not_published');
      expect(await statusOf(course.id)).toBe('draft');
    });

    it('refuses a non-UUID id with 422', async () => {
      const res = await admin.post(url('nope', '/archive'));
      expect(res.status).toBe(422);
      expectProblem(res, 'validation_failed');
    });
  });
});
