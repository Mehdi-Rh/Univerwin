import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './app.js';
import { factories, type Factories } from './factories.js';

describe('factories', () => {
  let t: TestApp;
  let f: Factories;

  beforeAll(async () => {
    t = await createTestApp();
    f = factories(t.db);
  });

  afterAll(async () => {
    await t.close();
  });

  it('create a full published course tree in one call', async () => {
    const tree = await f.courseTree({
      chapters: [
        { videos: [{ durationSeconds: 90, quizzesAt: [30, 60] }, {}], endQuiz: true },
        { videos: [{ status: 'processing', storageKey: null, durationSeconds: null }] },
      ],
    });
    expect(tree.course).toMatchObject({ status: 'published' });
    expect(tree.course.publishedAt).toBeInstanceOf(Date);
    const [first, second] = tree.chapters;
    expect(first?.position).toBe(0);
    expect(second?.position).toBe(1);
    expect(first?.videos.map((v) => [v.position, v.durationSeconds])).toEqual([
      [0, 90],
      [1, 60],
    ]);
    expect(first?.videos[0]?.quizzes.map((q) => [q.placement, q.atSecond])).toEqual([
      ['in_video', 30],
      ['in_video', 60],
    ]);
    expect(first?.endQuiz).toMatchObject({ placement: 'chapter_end', videoId: null });
    expect(first?.endQuiz?.questions[0]?.options.map((o) => o.isCorrect)).toEqual([true, false]);
    expect(second?.videos[0]?.status).toBe('processing');
    expect(second?.endQuiz).toBeNull();
  });

  it('create the learning rows around a tree', async () => {
    const tree = await f.courseTree({ status: 'draft' });
    expect(tree.course.publishedAt).toBeNull();
    const learner = await f.user();
    const admin = await f.user({ role: 'admin' });
    expect([learner.role, admin.role]).toEqual(['learner', 'admin']);
    expect(learner.email).not.toBe(admin.email);
    const enrollment = await f.enrollment(learner.id, tree.course.id);
    const video = tree.chapters[0]?.videos[0];
    const quiz = video?.quizzes[0];
    if (!video || !quiz) throw new Error('default tree has a video with a quiz');
    const progress = await f.progress(enrollment.id, video.id, { creditedSeconds: 12.5 });
    expect(progress.creditedSeconds).toBe(12.5);
    const attempt = await f.attempt(enrollment.id, quiz);
    expect(attempt).toMatchObject({ score: 100, passed: true });
    expect(attempt.snapshot).toMatchObject({ questions: [{ correct: true }] });
    const certificate = await f.certificate(enrollment.id);
    expect(certificate.code).toMatch(/^[A-Z2-7]{12}$/);
  });
});
