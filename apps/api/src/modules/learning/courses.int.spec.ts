import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, loginAs, type LoggedIn, type TestApp } from '../../../test/app.js';
import { expectContract, leakedFields } from '../../../test/contract.js';
import { factories, type Factories } from '../../../test/factories.js';
import { expectProblem } from '../../../test/problem.js';

// Tests the course page: GET /v1/courses/:courseId (courses.service.ts).
// Integration test: it starts the real API with a real database, Valkey and MinIO (in Docker, see createTestApp).
// It calls the API like a browser and checks the answer. Docker must be running.
// "@critical" at the end of a test name: this test also runs in CI on every push (pnpm test:critical).

describe('learner course page', () => {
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

  /** Calls the course page API as the learner. */
  const getCourse = (courseId: string) => learner.agent.get(`/v1/courses/${courseId}`);

  it('returns the outline, my %, what is left and the next action', async () => {
    const tree = await f.courseTree();
    const chapter = tree.chapters[0];
    const video = chapter?.videos[0];
    const inVideo = video?.quizzes[0];
    if (!chapter || !video || !inVideo || !chapter.endQuiz) throw new Error('bad tree');
    const enrollment = await f.enrollment(learner.user.id, tree.course.id);
    await f.progress(enrollment.id, video.id, { lastPosition: 12.5, creditedSeconds: 12.5 });

    const before = expectContract(await getCourse(tree.course.id), 'learnerGetCourse');
    expect(before).toMatchObject({
      status: 'published',
      enrolled: true,
      progressPercent: 0,
      remainingVideos: 1,
      remainingRequiredQuizzes: 2,
      completed: false,
      certificateCode: null,
      nextAction: { kind: 'video', videoId: video.id, resumeAt: 12.5 },
    });
    expect(before.chapters[0]?.videos[0]).toMatchObject({ lastPosition: 12.5, completed: false });
    expect(before.chapters[0]?.quizzes.map((q) => [q.id, q.locked])).toEqual([
      [inVideo.id, false],
      [chapter.endQuiz.id, true],
    ]);

    await t.db
      .updateTable('videoProgress')
      .set({ completedAt: new Date(), creditedSeconds: 60 })
      .where('enrollmentId', '=', enrollment.id)
      .execute();
    await f.attempt(enrollment.id, inVideo);
    const after = expectContract(await getCourse(tree.course.id), 'learnerGetCourse');
    expect(after).toMatchObject({
      progressPercent: 66,
      remainingVideos: 0,
      remainingRequiredQuizzes: 1,
      nextAction: { kind: 'quiz', quizId: chapter.endQuiz.id },
    });
    expect(after.chapters[0]?.quizzes[0]).toMatchObject({ bestScore: 100, passed: true });
    expect(after.chapters[0]?.quizzes[1]?.locked).toBe(false);
  });

  it('shows the outline with zeros before enrolling (A-21)', async () => {
    const tree = await f.courseTree();
    const body = expectContract(await getCourse(tree.course.id), 'learnerGetCourse');
    expect(body).toMatchObject({ enrolled: false, progressPercent: 0, nextAction: null });
    expect(body.chapters[0]?.videos).toHaveLength(1);
  });

  it('shows the certificate code once issued', async () => {
    const tree = await f.courseTree({ chapters: [{ videos: [{}] }] });
    const enrollment = await f.enrollment(learner.user.id, tree.course.id);
    await f.progress(enrollment.id, tree.chapters[0]?.videos[0]?.id ?? '', {
      completedAt: new Date(),
    });
    const certificate = await f.certificate(enrollment.id);
    const body = expectContract(await getCourse(tree.course.id), 'learnerGetCourse');
    expect(body).toMatchObject({ completed: true, progressPercent: 100 });
    expect(body.certificateCode).toBe(certificate.code);
  });

  it('answers 404 for a draft course, never 403 @critical', async () => {
    const draft = await f.courseTree({ status: 'draft' });
    expectProblem(await getCourse(draft.course.id), 'course_not_found');
    await f.enrollment(learner.user.id, draft.course.id);
    expectProblem(await getCourse(draft.course.id), 'course_not_found');
  });

  it('answers 404 for a deleted or unknown course', async () => {
    const deleted = await f.course({ deletedAt: new Date() });
    await f.enrollment(learner.user.id, deleted.id);
    expectProblem(await getCourse(deleted.id), 'course_not_found');
    expectProblem(await getCourse('0193f000-0000-7000-8000-00000000dead'), 'course_not_found');
  });

  it('shows an archived course to enrolled learners only (D-04) @critical', async () => {
    const archived = await f.courseTree({ status: 'archived' });
    expectProblem(await getCourse(archived.course.id), 'course_not_found');
    await f.enrollment(learner.user.id, archived.course.id);
    const body = expectContract(await getCourse(archived.course.id), 'learnerGetCourse');
    expect(body).toMatchObject({ status: 'archived', enrolled: true });
  });

  it('leaves a deleted video out of the outline and the % @critical', async () => {
    const tree = await f.courseTree({ chapters: [{ videos: [{}, { quizzesAt: [30] }] }] });
    const [kept, removed] = tree.chapters[0]?.videos ?? [];
    if (!kept || !removed) throw new Error('bad tree');
    const enrollment = await f.enrollment(learner.user.id, tree.course.id);
    await f.progress(enrollment.id, kept.id, { completedAt: new Date() });
    expect(
      expectContract(await getCourse(tree.course.id), 'learnerGetCourse').progressPercent,
    ).toBe(33);

    await t.db
      .updateTable('videos')
      .set({ deletedAt: new Date() })
      .where('id', '=', removed.id)
      .execute();
    const body = expectContract(await getCourse(tree.course.id), 'learnerGetCourse');
    expect(body.chapters[0]?.videos.map((v) => v.id)).toEqual([kept.id]);
    expect(body.chapters[0]?.quizzes).toEqual([]);
    expect(body).toMatchObject({ progressPercent: 100, remainingVideos: 0, completed: true });
  });

  it('leaves videos that are not ready out of the outline', async () => {
    const tree = await f.courseTree({
      chapters: [{ videos: [{}, { status: 'processing', durationSeconds: null }] }],
    });
    const body = expectContract(await getCourse(tree.course.id), 'learnerGetCourse');
    expect(body.chapters[0]?.videos).toHaveLength(1);
  });

  it('never sends correct answers or storage keys @critical', async () => {
    const tree = await f.courseTree({ coverKey: 'courses/any/cover/c.png' });
    await f.enrollment(learner.user.id, tree.course.id);
    const res = await getCourse(tree.course.id);
    expectContract(res, 'learnerGetCourse');
    expect(leakedFields(res.body)).toEqual([]);
    expect(JSON.stringify(res.body)).not.toContain(tree.chapters[0]?.videos[0]?.storageKey);
  });

  it('refuses a course id that is not a UUID with 422', async () => {
    expectProblem(await getCourse('not-a-uuid'), 'validation_failed');
  });
});
