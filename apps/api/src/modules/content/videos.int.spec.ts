import type TestAgent from 'supertest/lib/agent.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, loginAs, type TestApp } from '../../../test/app.js';
import { expectContract } from '../../../test/contract.js';
import { factories, type Factories } from '../../../test/factories.js';
import { expectProblem } from '../../../test/problem.js';

const missingId = '0193a000-0000-7000-8000-00000000dead';

describe('admin videos', () => {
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
  const reorder = (chapterId: string, videoIds: string[]) =>
    admin.put(`/admin/v1/chapters/${chapterId}/video-order`).send({ videoIds });
  const positionsIn = async (chapterId: string) =>
    (
      await t.db
        .selectFrom('videos')
        .select(['id', 'position'])
        .where('chapterId', '=', chapterId)
        .where('deletedAt', 'is', null)
        .orderBy('position')
        .execute()
    ).map(({ id, position }) => [id, position]);

  describe('video-order', () => {
    it('reorders the videos of a chapter', async () => {
      const { course, chapters } = await f.courseTree({ chapters: [{ videos: [{}, {}, {}] }] });
      const chapter = chapters[0];
      const [a, b, c] = chapter?.videos.map(({ id }) => id) as [string, string, string];
      const res = await reorder(chapter?.id ?? '', [c, a, b]);
      expect(res.status).toBe(204);
      expectContract(res, 'adminReorderVideos');
      expect((await treeOf(course.id))[0]?.videos.map((v) => v.id)).toEqual([c, a, b]);
    });

    it('moves a video and its in-video quiz to another chapter, positions unique in both', async () => {
      const { course, chapters } = await f.courseTree({
        chapters: [{ videos: [{}, { quizzesAt: [30] }, {}] }, { videos: [{}] }],
      });
      const [source, target] = chapters;
      if (!source || !target) throw new Error('tree not built');
      const [s0, moved, s2] = source.videos.map(({ id }) => id) as [string, string, string];
      const t0 = target.videos[0]?.id ?? '';
      const quizId = source.videos[1]?.quizzes[0]?.id;

      expect((await reorder(target.id, [moved, t0])).status).toBe(204);

      expect(await positionsIn(target.id)).toEqual([
        [moved, 0],
        [t0, 1],
      ]);
      const left = await positionsIn(source.id);
      expect(left.map(([id]) => id)).toEqual([s0, s2]);
      expect(new Set(left.map(([, position]) => position)).size).toBe(2);
      const quiz = await t.db
        .selectFrom('quizzes')
        .select(['chapterId', 'videoId'])
        .where('id', '=', quizId ?? '')
        .executeTakeFirstOrThrow();
      expect(quiz).toEqual({ chapterId: target.id, videoId: moved });
      const tree = await treeOf(course.id);
      expect(tree[1]?.videos.map((v) => v.id)).toEqual([moved, t0]);
      expect(tree[1]?.quizzes.map((q) => q.id)).toEqual([quizId]);
      expect(tree[0]?.quizzes).toEqual([]);
    });

    it('refuses a video of another course with order_mismatch 422', async () => {
      const chapter = (await f.courseTree()).chapters[0];
      const foreign = (await f.courseTree()).chapters[0]?.videos[0]?.id ?? '';
      const own = chapter?.videos[0]?.id ?? '';
      const res = await reorder(chapter?.id ?? '', [own, foreign]);
      expect(res.status).toBe(422);
      expectProblem(res, 'order_mismatch');
      expect(await positionsIn(chapter?.id ?? '')).toEqual([[own, 0]]);
    });

    it('refuses a list missing one of the chapter videos, a repeat or a deleted video', async () => {
      const chapter = (await f.courseTree({ chapters: [{ videos: [{}, {}] }] })).chapters[0];
      const [a, b] = chapter?.videos.map(({ id }) => id) as [string, string];
      const deleted = (await f.video(chapter?.id ?? '', { deletedAt: new Date() })).id;
      for (const ids of [[a], [a, b, b], [a, b, deleted]]) {
        expectProblem(await reorder(chapter?.id ?? '', ids), 'order_mismatch');
      }
    });

    it('refuses a move that puts more than 20 quizzes in the chapter with limit_reached 409', async () => {
      const seconds = Array.from({ length: 20 }, (_, i) => i + 1);
      const { chapters } = await f.courseTree({
        chapters: [{ videos: [{ quizzesAt: seconds }] }, { videos: [{ quizzesAt: [5] }] }],
      });
      const [target, source] = chapters;
      const ids = [target?.videos[0]?.id ?? '', source?.videos[0]?.id ?? ''];
      const res = await reorder(target?.id ?? '', ids);
      expect(res.status).toBe(409);
      expectProblem(res, 'limit_reached');
    });

    it('answers 404 for a missing or deleted chapter, 422 for an empty list', async () => {
      const deleted = await f.chapter((await f.course()).id, { deletedAt: new Date() });
      expectProblem(await reorder(missingId, [missingId]), 'chapter_not_found');
      expectProblem(await reorder(deleted.id, [missingId]), 'chapter_not_found');
      expectProblem(await reorder(missingId, []), 'validation_failed');
    });
  });

  describe('rename', () => {
    it('renames a video and returns it', async () => {
      const video = (await f.courseTree()).chapters[0]?.videos[0];
      const res = await admin.patch(`/admin/v1/videos/${video?.id}`).send({ title: 'Intro' });
      expect(expectContract(res, 'adminUpdateVideo')).toMatchObject({
        id: video?.id,
        chapterId: video?.chapterId,
        title: 'Intro',
        status: 'ready',
        durationSeconds: 60,
      });
    });

    it('refuses an empty title with 422', async () => {
      const video = (await f.courseTree()).chapters[0]?.videos[0];
      const res = await admin.patch(`/admin/v1/videos/${video?.id}`).send({ title: '' });
      expectProblem(res, 'validation_failed');
    });
  });

  describe('delete', () => {
    it('hides the video and its in-video quizzes from the tree', async () => {
      const { course, chapters } = await f.courseTree();
      const res = await admin.delete(`/admin/v1/videos/${chapters[0]?.videos[0]?.id}`);
      expect(res.status).toBe(204);
      expectContract(res, 'adminDeleteVideo');
      const chapter = (await treeOf(course.id))[0];
      expect(chapter?.videos).toEqual([]);
      expect(chapter?.quizzes.map((q) => q.placement)).toEqual(['chapter_end']);
    });

    it('answers 404 for a missing video, a deleted one or one of a deleted chapter', async () => {
      const course = await f.course();
      const deleted = await f.video((await f.chapter(course.id)).id, { deletedAt: new Date() });
      const orphan = await f.video((await f.chapter(course.id, { deletedAt: new Date() })).id);
      for (const id of [missingId, deleted.id, orphan.id]) {
        expectProblem(await admin.delete(`/admin/v1/videos/${id}`), 'video_not_found');
        expectProblem(
          await admin.patch(`/admin/v1/videos/${id}`).send({ title: 'X' }),
          'video_not_found',
        );
      }
    });

    it('answers 422 for a non-UUID video id', async () => {
      expectProblem(await admin.delete('/admin/v1/videos/nope'), 'validation_failed');
    });

    it('delete a video → learners’ progress and attempts still exist @critical', async () => {
      const { course, chapters } = await f.courseTree();
      const video = chapters[0]?.videos[0];
      const quiz = video?.quizzes[0];
      if (!video || !quiz) throw new Error('tree not built');
      const learner = await f.user();
      const enrollment = await f.enrollment(learner.id, course.id);
      const progress = await f.progress(enrollment.id, video.id, { creditedSeconds: 45 });
      const attempt = await f.attempt(enrollment.id, quiz);

      expect((await admin.delete(`/admin/v1/videos/${video.id}`)).status).toBe(204);

      const kept = await t.db
        .selectFrom('videoProgress')
        .select(['id', 'creditedSeconds'])
        .where('id', '=', progress.id)
        .executeTakeFirst();
      expect(kept).toEqual({ id: progress.id, creditedSeconds: 45 });
      const keptAttempt = await t.db
        .selectFrom('quizAttempts')
        .select('id')
        .where('id', '=', attempt.id)
        .executeTakeFirst();
      expect(keptAttempt?.id).toBe(attempt.id);
    });
  });
});
