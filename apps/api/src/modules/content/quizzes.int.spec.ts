import type TestAgent from 'supertest/lib/agent.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, loginAs, type TestApp } from '../../../test/app.js';
import { expectContract } from '../../../test/contract.js';
import { factories, type Factories } from '../../../test/factories.js';
import { expectProblem } from '../../../test/problem.js';

const missingId = '0193a000-0000-7000-8000-00000000dead';

describe('admin quizzes', () => {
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
  const create = (chapterId: string, body: object) =>
    admin.post(`/admin/v1/chapters/${chapterId}/quizzes`).send(body);
  const inVideo = (videoId: string | undefined, atSecond: number) => ({
    title: 'Checkpoint',
    placement: 'in_video',
    videoId,
    atSecond,
    passScore: 70,
    required: true,
  });
  const chapterEnd = {
    title: 'Chapter test',
    placement: 'chapter_end',
    passScore: 60,
    required: false,
  };
  // One chapter with one ready 60 s video and no quiz.
  const bareChapter = async () => {
    const { course, chapters } = await f.courseTree({ chapters: [{}] });
    const chapter = chapters[0];
    if (!chapter?.videos[0]) throw new Error('tree not built');
    return { course, chapter, video: chapter.videos[0] };
  };

  describe('create', () => {
    it('creates an in-video quiz at 30 s on a ready 60 s video', async () => {
      const { course, chapter, video } = await bareChapter();
      const res = await create(chapter.id, inVideo(video.id, 30));
      expect(res.status).toBe(201);
      const quiz = expectContract(res, 'adminCreateQuiz');
      expect(quiz).toMatchObject({
        chapterId: chapter.id,
        title: 'Checkpoint',
        placement: 'in_video',
        videoId: video.id,
        atSecond: 30,
        passScore: 70,
        required: true,
        questions: [],
      });
      expect((await treeOf(course.id))[0]?.quizzes.map(({ id }) => id)).toEqual([quiz.id]);
    });

    it('creates an end-of-chapter quiz with no video and no second', async () => {
      const { chapter } = await bareChapter();
      const quiz = expectContract(await create(chapter.id, chapterEnd), 'adminCreateQuiz');
      expect(quiz).toMatchObject({ placement: 'chapter_end', videoId: null, atSecond: null });
    });

    it('refuses a pass score of 101 with 422', async () => {
      const { chapter, video } = await bareChapter();
      const res = await create(chapter.id, { ...inVideo(video.id, 30), passScore: 101 });
      expect(expectProblem(res, 'validation_failed').errors?.[0]?.path).toBe('body.passScore');
    });

    it('refuses an in-video quiz without its second, or an end quiz with a video, with 422', async () => {
      const { chapter, video } = await bareChapter();
      const noSecond = await create(chapter.id, { ...inVideo(video.id, 0), atSecond: undefined });
      expect(expectProblem(noSecond, 'validation_failed').errors?.[0]?.path).toBe('body.atSecond');
      const endWithVideo = await create(chapter.id, { ...chapterEnd, videoId: video.id });
      expect(expectProblem(endWithVideo, 'validation_failed').errors?.[0]?.path).toBe(
        'body.videoId',
      );
    });

    it('refuses atSecond equal to the duration with at_second_out_of_range 422', async () => {
      const { chapter, video } = await bareChapter();
      const res = await create(chapter.id, inVideo(video.id, 60));
      expect(res.status).toBe(422);
      expectProblem(res, 'at_second_out_of_range');
      expect(
        expectContract(await create(chapter.id, inVideo(video.id, 59)), 'adminCreateQuiz'),
      ).toBeTruthy();
    });

    it('refuses a quiz on a processing video with video_not_ready 409', async () => {
      const { chapter } = await bareChapter();
      const processing = await f.video(chapter.id, {
        status: 'processing',
        durationSeconds: null,
        sizeBytes: null,
      });
      const res = await create(chapter.id, inVideo(processing.id, 5));
      expect(res.status).toBe(409);
      expectProblem(res, 'video_not_ready');
    });

    it('refuses a second end-of-chapter quiz with chapter_end_quiz_exists 409', async () => {
      const { chapter } = await bareChapter();
      expectContract(await create(chapter.id, chapterEnd), 'adminCreateQuiz');
      const res = await create(chapter.id, chapterEnd);
      expect(res.status).toBe(409);
      expectProblem(res, 'chapter_end_quiz_exists');
    });

    it('allows a new end quiz once the old one is deleted', async () => {
      const { chapter } = await bareChapter();
      const old = expectContract(await create(chapter.id, chapterEnd), 'adminCreateQuiz');
      expect((await admin.delete(`/admin/v1/quizzes/${old.id}`)).status).toBe(204);
      expect((await create(chapter.id, chapterEnd)).status).toBe(201);
    });

    it('refuses two quizzes at the same second of a video with 422 on atSecond', async () => {
      const { chapter, video } = await bareChapter();
      expectContract(await create(chapter.id, inVideo(video.id, 30)), 'adminCreateQuiz');
      const res = await create(chapter.id, inVideo(video.id, 30));
      expect(expectProblem(res, 'validation_failed').errors?.[0]?.path).toBe('body.atSecond');
    });

    it('refuses a video of another chapter with video_not_found 404', async () => {
      const { chapter } = await bareChapter();
      const other = await bareChapter();
      const res = await create(chapter.id, inVideo(other.video.id, 10));
      expect(res.status).toBe(404);
      expectProblem(res, 'video_not_found');
    });

    it('refuses a 21st quiz in a chapter with limit_reached 409', async () => {
      const seconds = Array.from({ length: 20 }, (_, i) => i + 1);
      const { chapters } = await f.courseTree({ chapters: [{ videos: [{ quizzesAt: seconds }] }] });
      const chapter = chapters[0];
      const res = await create(chapter?.id ?? '', inVideo(chapter?.videos[0]?.id, 40));
      expect(res.status).toBe(409);
      expectProblem(res, 'limit_reached');
    });

    it('answers chapter_not_found 404 for a missing or deleted chapter', async () => {
      const deleted = await f.chapter((await f.course()).id, { deletedAt: new Date() });
      expectProblem(await create(missingId, chapterEnd), 'chapter_not_found');
      expectProblem(await create(deleted.id, chapterEnd), 'chapter_not_found');
    });
  });

  describe('update', () => {
    const update = (quizId: string | undefined, body: object) =>
      admin.patch(`/admin/v1/quizzes/${quizId}`).send(body);

    it('edits title, pass score and required, keeping the placement', async () => {
      const quiz = (await f.courseTree()).chapters[0]?.videos[0]?.quizzes[0];
      const res = await update(quiz?.id, { title: 'Renamed', passScore: 90, required: false });
      expect(expectContract(res, 'adminUpdateQuiz')).toMatchObject({
        id: quiz?.id,
        title: 'Renamed',
        passScore: 90,
        required: false,
        placement: 'in_video',
        videoId: quiz?.videoId,
        atSecond: 30,
      });
    });

    it('moves an in-video quiz to another second of its video', async () => {
      const quiz = (await f.courseTree()).chapters[0]?.videos[0]?.quizzes[0];
      const res = await update(quiz?.id, { atSecond: 45 });
      expect(expectContract(res, 'adminUpdateQuiz')).toMatchObject({ atSecond: 45 });
    });

    it('runs the same checks on edit', async () => {
      const { chapters } = await f.courseTree();
      const quiz = chapters[0]?.videos[0]?.quizzes[0];
      expectProblem(await update(quiz?.id, { atSecond: 60 }), 'at_second_out_of_range');
      expectProblem(
        await update(quiz?.id, { placement: 'chapter_end' }),
        'chapter_end_quiz_exists',
      );
      expectProblem(await update(quiz?.id, { passScore: -1 }), 'validation_failed');
      const processing = await f.video(chapters[0]?.id ?? '', {
        status: 'processing',
        durationSeconds: null,
        sizeBytes: null,
      });
      expectProblem(await update(quiz?.id, { videoId: processing.id }), 'video_not_ready');
    });

    it('turns an in-video quiz into the end-of-chapter quiz', async () => {
      const quiz = (await f.courseTree({ chapters: [{ videos: [{ quizzesAt: [30] }] }] }))
        .chapters[0]?.videos[0]?.quizzes[0];
      const res = await update(quiz?.id, { placement: 'chapter_end' });
      expect(expectContract(res, 'adminUpdateQuiz')).toMatchObject({
        placement: 'chapter_end',
        videoId: null,
        atSecond: null,
      });
    });

    it('turns the end quiz into an in-video quiz only with a video and a second', async () => {
      const chapter = (await f.courseTree()).chapters[0];
      const end = chapter?.endQuiz;
      const half = await update(end?.id, { placement: 'in_video' });
      expectProblem(half, 'validation_failed');
      const res = await update(end?.id, {
        placement: 'in_video',
        videoId: chapter?.videos[0]?.id,
        atSecond: 10,
      });
      expect(expectContract(res, 'adminUpdateQuiz')).toMatchObject({
        placement: 'in_video',
        videoId: chapter?.videos[0]?.id,
        atSecond: 10,
      });
    });

    it('answers quiz_not_found 404 for a missing or deleted quiz', async () => {
      const chapter = await f.chapter((await f.course()).id);
      const deleted = await f.quiz(chapter.id, { deletedAt: new Date() });
      expectProblem(await update(missingId, { title: 'X' }), 'quiz_not_found');
      expectProblem(await update(deleted.id, { title: 'X' }), 'quiz_not_found');
    });
  });

  describe('delete', () => {
    it('hides the quiz and keeps its attempts', async () => {
      const { course, chapters } = await f.courseTree();
      const quiz = chapters[0]?.endQuiz;
      if (!quiz) throw new Error('tree not built');
      const learner = await f.user();
      const attempt = await f.attempt((await f.enrollment(learner.id, course.id)).id, quiz);
      const res = await admin.delete(`/admin/v1/quizzes/${quiz.id}`);
      expect(res.status).toBe(204);
      expectContract(res, 'adminDeleteQuiz');
      expect((await treeOf(course.id))[0]?.quizzes.map(({ placement }) => placement)).toEqual([
        'in_video',
      ]);
      const kept = await t.db
        .selectFrom('quizAttempts')
        .select('id')
        .where('id', '=', attempt.id)
        .executeTakeFirst();
      expect(kept).toEqual({ id: attempt.id });
    });

    it('answers 404 when deleted twice, 422 for a bad id', async () => {
      const quiz = (await f.courseTree()).chapters[0]?.endQuiz;
      expect((await admin.delete(`/admin/v1/quizzes/${quiz?.id}`)).status).toBe(204);
      expectProblem(await admin.delete(`/admin/v1/quizzes/${quiz?.id}`), 'quiz_not_found');
      expectProblem(await admin.delete('/admin/v1/quizzes/not-a-uuid'), 'validation_failed');
    });
  });
});
