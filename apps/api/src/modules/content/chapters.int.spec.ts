import type TestAgent from 'supertest/lib/agent.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, loginAs, type TestApp } from '../../../test/app.js';
import { expectContract } from '../../../test/contract.js';
import { factories, type Factories } from '../../../test/factories.js';
import { expectProblem } from '../../../test/problem.js';

const missingId = '0193a000-0000-7000-8000-00000000dead';

describe('admin chapters', () => {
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

  const treeOf = async (courseId: string) =>
    expectContract(await admin.get(`/admin/v1/courses/${courseId}`), 'adminGetCourse').chapters;
  const createChapter = (courseId: string, title: string) =>
    admin.post(`/admin/v1/courses/${courseId}/chapters`).send({ title });
  const reorder = (courseId: string, chapterIds: string[]) =>
    admin.put(`/admin/v1/courses/${courseId}/chapter-order`).send({ chapterIds });

  it('creates, reorders, renames and deletes chapters', async () => {
    const course = await f.course({ status: 'draft' });
    const first = expectContract(await createChapter(course.id, 'Bases'), 'adminCreateChapter');
    const secondRes = await createChapter(course.id, 'Suite');
    expect(secondRes.status).toBe(201);
    const second = expectContract(secondRes, 'adminCreateChapter');
    expect(second).toEqual({ id: second.id, title: 'Suite', videos: [], quizzes: [] });
    expect((await treeOf(course.id)).map((c) => c.title)).toEqual(['Bases', 'Suite']);

    const reordered = await reorder(course.id, [second.id, first.id]);
    expect(reordered.status).toBe(204);
    expectContract(reordered, 'adminReorderChapters');
    expect((await treeOf(course.id)).map((c) => c.id)).toEqual([second.id, first.id]);

    const renamed = await admin
      .patch(`/admin/v1/chapters/${first.id}`)
      .send({ title: 'Les bases' });
    expect(expectContract(renamed, 'adminUpdateChapter').title).toBe('Les bases');

    const deleted = await admin.delete(`/admin/v1/chapters/${second.id}`);
    expect(deleted.status).toBe(204);
    expectContract(deleted, 'adminDeleteChapter');
    expect((await treeOf(course.id)).map((c) => c.id)).toEqual([first.id]);
  });

  describe('create', () => {
    it('appends after the last live chapter, even when one was deleted', async () => {
      const { course, chapters } = await f.courseTree({ chapters: [{}, {}] });
      await admin.delete(`/admin/v1/chapters/${chapters[1]?.id}`);
      const created = expectContract(await createChapter(course.id, 'New'), 'adminCreateChapter');
      expect((await treeOf(course.id)).map((c) => c.id)).toEqual([chapters[0]?.id, created.id]);
    });

    it('refuses an empty title with 422', async () => {
      const res = await createChapter((await f.course()).id, '');
      expect(expectProblem(res, 'validation_failed').errors?.map((e) => e.path)).toEqual([
        'body.title',
      ]);
    });

    it('answers 404 for a missing or deleted course', async () => {
      expectProblem(await createChapter(missingId, 'X'), 'course_not_found');
      const course = await f.course({ deletedAt: new Date() });
      expectProblem(await createChapter(course.id, 'X'), 'course_not_found');
    });

    it('refuses a 51st chapter with limit_reached 409', async () => {
      const course = await f.course();
      for (let i = 0; i < 50; i++) await f.chapter(course.id);
      const res = await createChapter(course.id, 'One too many');
      expect(res.status).toBe(409);
      expectProblem(res, 'limit_reached');
    });
  });

  describe('chapter-order', () => {
    it('refuses a list with a missing id with order_mismatch 422', async () => {
      const { course, chapters } = await f.courseTree({ chapters: [{}, {}] });
      const res = await reorder(course.id, [chapters[0]?.id ?? '']);
      expect(res.status).toBe(422);
      expectProblem(res, 'order_mismatch');
    });

    it('refuses a repeated id, a deleted chapter or another course chapter', async () => {
      const { course, chapters } = await f.courseTree({ chapters: [{}, {}] });
      const [a, b] = chapters.map(({ id }) => id) as [string, string];
      const other = (await f.courseTree()).chapters[0]?.id ?? '';
      const deleted = (await f.chapter(course.id, { deletedAt: new Date() })).id;
      for (const ids of [
        [a, a],
        [a, b, deleted],
        [a, b, other],
      ]) {
        expectProblem(await reorder(course.id, ids), 'order_mismatch');
      }
      expect((await treeOf(course.id)).map((c) => c.id)).toEqual([a, b]);
    });

    it('ignores deleted chapters when reordering', async () => {
      const { course, chapters } = await f.courseTree({ chapters: [{}, {}, {}] });
      const [a, b, c] = chapters.map(({ id }) => id) as [string, string, string];
      await admin.delete(`/admin/v1/chapters/${b}`);
      expect((await reorder(course.id, [c, a])).status).toBe(204);
      expect((await treeOf(course.id)).map((ch) => ch.id)).toEqual([c, a]);
    });

    it('answers 404 for a missing course and 422 for a non-UUID id', async () => {
      expectProblem(await reorder(missingId, [missingId]), 'course_not_found');
      expectProblem(await reorder(missingId, ['nope']), 'validation_failed');
    });
  });

  describe('rename and delete', () => {
    it('refuses an empty title with 422', async () => {
      const chapter = await f.chapter((await f.course()).id);
      const res = await admin.patch(`/admin/v1/chapters/${chapter.id}`).send({ title: '' });
      expectProblem(res, 'validation_failed');
    });

    it('answers 404 for a missing chapter, a deleted one or one of a deleted course', async () => {
      const deleted = await f.chapter((await f.course()).id, { deletedAt: new Date() });
      const orphan = await f.chapter((await f.course({ deletedAt: new Date() })).id);
      for (const id of [missingId, deleted.id, orphan.id]) {
        expectProblem(
          await admin.patch(`/admin/v1/chapters/${id}`).send({ title: 'X' }),
          'chapter_not_found',
        );
        expectProblem(await admin.delete(`/admin/v1/chapters/${id}`), 'chapter_not_found');
      }
    });

    it('answers 422 for a non-UUID chapter id', async () => {
      expectProblem(await admin.delete('/admin/v1/chapters/nope'), 'validation_failed');
    });

    it('returns the renamed chapter with its videos and quizzes', async () => {
      const { chapters } = await f.courseTree();
      const chapter = chapters[0];
      const res = await admin.patch(`/admin/v1/chapters/${chapter?.id}`).send({ title: 'New' });
      const body = expectContract(res, 'adminUpdateChapter');
      expect(body.videos.map((v) => v.id)).toEqual(chapter?.videos.map((v) => v.id));
      expect(body.quizzes).toHaveLength(2);
    });
  });

  it('delete a chapter → learners’ progress and attempts still exist @critical', async () => {
    const { course, chapters } = await f.courseTree();
    const chapter = chapters[0];
    const video = chapter?.videos[0];
    const quiz = chapter?.endQuiz;
    if (!chapter || !video || !quiz) throw new Error('tree not built');
    const learner = await f.user();
    const enrollment = await f.enrollment(learner.id, course.id);
    const progress = await f.progress(enrollment.id, video.id, { creditedSeconds: 30 });
    const attempt = await f.attempt(enrollment.id, quiz);

    expect((await admin.delete(`/admin/v1/chapters/${chapter.id}`)).status).toBe(204);

    expect(await treeOf(course.id)).toEqual([]);
    const kept = await t.db
      .selectFrom('videoProgress')
      .select(['id', 'creditedSeconds'])
      .where('id', '=', progress.id)
      .executeTakeFirst();
    expect(kept).toEqual({ id: progress.id, creditedSeconds: 30 });
    const keptAttempt = await t.db
      .selectFrom('quizAttempts')
      .select('id')
      .where('id', '=', attempt.id)
      .executeTakeFirst();
    expect(keptAttempt?.id).toBe(attempt.id);
  });
});
