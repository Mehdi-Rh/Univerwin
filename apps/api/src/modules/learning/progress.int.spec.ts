import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, loginAs, type LoggedIn, type TestApp } from '../../../test/app.js';
import { expectContract } from '../../../test/contract.js';
import { factories, type Factories } from '../../../test/factories.js';
import { expectProblem } from '../../../test/problem.js';
import { certificateJobId, CertificateQueue } from '../certificates/certificate.queue.js';

// Tests the progress reports: POST /v1/videos/:videoId/progress (progress.service.ts), with the anti-skip rules.
// Integration test: it starts the real API with a real database, Valkey and MinIO (in Docker, see createTestApp).
// It calls the API like a browser and checks the answer. Docker must be running.
// "@critical" at the end of a test name: this test also runs in CI on every push (pnpm test:critical).

describe('POST /v1/videos/{videoId}/progress', () => {
  let t: TestApp;
  let f: Factories;
  let learner: LoggedIn;
  let seq = 0;

  // Before all tests: start a test API, make the test-data helper `f` (factories),
  // and log in as a learner. After all tests: stop the test API.
  beforeAll(async () => {
    t = await createTestApp();
    f = factories(t.db);
    learner = await loginAs(t, 'learner');
  });

  afterAll(() => t.close());

  /** Sends one progress report as the learner. `clientSeq` grows by 1 each time unless given. */
  const report = (videoId: string, position: number, clientSeq = ++seq) =>
    learner.agent.post(`/v1/videos/${videoId}/progress`).send({ position, clientSeq });
  /** Moves the test clock forward by `s` seconds (no real waiting). */
  const seconds = (s: number) => t.clock.advance(s * 1000);
  /** Reads the saved progress row of one enrolment and one video from the database. */
  const row = (enrollmentId: string, videoId: string) =>
    t.db
      .selectFrom('videoProgress')
      .selectAll()
      .where('enrollmentId', '=', enrollmentId)
      .where('videoId', '=', videoId)
      .executeTakeFirst();

  // A published course with one video, the learner enrolled; nothing else to do in the course by default.
  const enrolledVideo = async (video: { durationSeconds?: number; quizzesAt?: number[] } = {}) => {
    const tree = await f.courseTree({ chapters: [{ videos: [video] }] });
    const enrollment = await f.enrollment(learner.user.id, tree.course.id);
    const first = tree.chapters[0]?.videos[0];
    if (!first) throw new Error('tree has no video');
    return { video: first, enrollment, courseId: tree.course.id };
  };

  it('credits real watch time, resumes at the last position and completes at 90 %', async () => {
    const { video, enrollment } = await enrolledVideo();
    const baseline = expectContract(await report(video.id, 0), 'learnerReportProgress');
    expect(baseline).toEqual({ lastPosition: 0, creditedSeconds: 0, completed: false });

    seconds(15);
    const watched = expectContract(await report(video.id, 15), 'learnerReportProgress');
    expect(watched).toEqual({ lastPosition: 15, creditedSeconds: 15, completed: false });
    const resume = expectContract(
      await learner.agent.get(`/v1/videos/${video.id}/playback`),
      'learnerGetPlayback',
    );
    expect(resume).toMatchObject({ resumeAt: 15, creditedSeconds: 15 });

    const queue = t.app.get(CertificateQueue).queue;
    for (const position of [30, 45]) {
      seconds(15);
      await report(video.id, position);
    }
    expect(await queue.getJob(certificateJobId(enrollment.id))).toBeUndefined();
    seconds(9);
    const done = expectContract(await report(video.id, 54), 'learnerReportProgress');
    expect(done).toEqual({ lastPosition: 54, creditedSeconds: 54, completed: true });
    expect((await row(enrollment.id, video.id))?.completedAt).toEqual(t.clock.now());
    expect(await queue.getJob(certificateJobId(enrollment.id))).toBeDefined();
  });

  it('moves the enrolment to the top of my courses (last activity)', async () => {
    const { video, enrollment } = await enrolledVideo();
    seconds(60);
    await report(video.id, 0);
    const updated = await t.db
      .selectFrom('enrollments')
      .select('lastActivityAt')
      .where('id', '=', enrollment.id)
      .executeTakeFirstOrThrow();
    expect(updated.lastActivityAt).toEqual(t.clock.now());
  });

  it.each([
    ['a position past the duration', { position: 60.5, clientSeq: 1 }, 'body.position'],
    ['a negative position', { position: -1, clientSeq: 1 }, 'body.position'],
    ['no clientSeq', { position: 1 }, 'body.clientSeq'],
  ])('refuses %s with 422 validation_failed', async (_, body, path) => {
    const { video, enrollment } = await enrolledVideo();
    const res = await learner.agent.post(`/v1/videos/${video.id}/progress`).send(body);
    expect(expectProblem(res, 'validation_failed').errors?.map((e) => e.path)).toContain(path);
    expect(await row(enrollment.id, video.id)).toBeUndefined();
  });

  it('credits at most 2 × elapsed time: +10 min claimed after 15 s → 30 s @critical', async () => {
    const { video } = await enrolledVideo({ durationSeconds: 900 });
    await report(video.id, 0);
    seconds(15);
    const body = expectContract(await report(video.id, 600), 'learnerReportProgress');
    expect(body.creditedSeconds).toBeLessThanOrEqual(30);
    expect(body).toEqual({ lastPosition: 600, creditedSeconds: 30, completed: false });
  });

  it('ignores a duplicate or older clientSeq and answers the current state @critical', async () => {
    const { video, enrollment } = await enrolledVideo();
    await report(video.id, 0, 1000);
    seconds(15);
    const current = expectContract(await report(video.id, 15, 2000), 'learnerReportProgress');
    for (const [clientSeq, position] of [
      [2000, 40],
      [1500, 50],
    ] as const) {
      seconds(15);
      const res = await report(video.id, position, clientSeq);
      expect(expectContract(res, 'learnerReportProgress')).toEqual(current);
    }
    expect(await row(enrollment.id, video.id)).toMatchObject({
      lastPosition: 15,
      creditedSeconds: 15,
      lastSeq: 2000,
    });
  });

  it('never double-credits concurrent reports (row lock) @critical', async () => {
    const { video, enrollment } = await enrolledVideo();
    const first = await Promise.all([1, 2, 3].map((n) => report(video.id, 0, 10 + n)));
    expect(first.map((res) => res.status)).toEqual([200, 200, 200]);
    seconds(15);
    const next = await Promise.all(
      [20, 30, 40, 50].map((position, n) => report(video.id, position, 20 + n)),
    );
    expect(next.map((res) => res.status)).toEqual([200, 200, 200, 200]);
    const saved = await row(enrollment.id, video.id);
    expect(saved?.creditedSeconds).toBeLessThanOrEqual(30);
    expect(saved?.lastSeq).toBe(23);
    const rows = await t.db
      .selectFrom('videoProgress')
      .select('id')
      .where('enrollmentId', '=', enrollment.id)
      .execute();
    expect(rows).toHaveLength(1);
  });

  it('stops credit at an unsubmitted quiz: 409 quiz_not_answered, then goes on once submitted @critical', async () => {
    const tree = await f.courseTree({ chapters: [{ videos: [{ quizzesAt: [30] }] }] });
    const enrollment = await f.enrollment(learner.user.id, tree.course.id);
    const video = tree.chapters[0]?.videos[0];
    const quiz = video?.quizzes[0];
    if (!video || !quiz) throw new Error('tree has no quiz');

    await report(video.id, 0);
    seconds(25);
    const res = await report(video.id, 45);
    const problem = expectProblem(res, 'quiz_not_answered');
    expect(problem).toMatchObject({ status: 409, quizId: quiz.id, creditedSeconds: 30 });
    expect(await row(enrollment.id, video.id)).toMatchObject({
      lastPosition: 30,
      creditedSeconds: 30,
    });

    await f.attempt(enrollment.id, quiz, { score: 0, passed: false });
    seconds(15);
    const after = expectContract(await report(video.id, 45), 'learnerReportProgress');
    expect(after).toEqual({ lastPosition: 45, creditedSeconds: 45, completed: false });
  });

  it('refuses a learner not enrolled with 403 not_enrolled @critical', async () => {
    const tree = await f.courseTree();
    const videoId = tree.chapters[0]?.videos[0]?.id ?? '';
    expectProblem(await report(videoId, 0), 'not_enrolled');
    const rows = await t.db
      .selectFrom('videoProgress')
      .select('id')
      .where('videoId', '=', videoId)
      .execute();
    expect(rows).toHaveLength(0);
  });

  it.each([
    ['a draft course', { status: 'draft' }, true],
    ['an archived course without enrolment', { status: 'archived' }, false],
    ['a deleted course', { deletedAt: new Date() }, true],
  ])('answers 404 video_not_found for a video of %s @critical', async (_, course, enrol) => {
    const tree = await f.courseTree(course);
    if (enrol) await f.enrollment(learner.user.id, tree.course.id);
    expectProblem(await report(tree.chapters[0]?.videos[0]?.id ?? '', 0), 'video_not_found');
  });

  it.each([
    ['not ready', { status: 'processing', durationSeconds: null }],
    ['deleted', { deletedAt: new Date() }],
  ])('answers 404 video_not_found for a video %s', async (_, video) => {
    const tree = await f.courseTree({ chapters: [{ videos: [{}, video] }] });
    await f.enrollment(learner.user.id, tree.course.id);
    expectProblem(await report(tree.chapters[0]?.videos[1]?.id ?? '', 0), 'video_not_found');
  });

  it('cannot attach a report to another course enrolment (cross-course) @critical', async () => {
    const enrolled = await enrolledVideo();
    const other = await f.courseTree();
    const otherVideoId = other.chapters[0]?.videos[0]?.id ?? '';
    expectProblem(await report(otherVideoId, 0), 'not_enrolled');
    const rows = await t.db
      .selectFrom('videoProgress')
      .select('id')
      .where((eb) =>
        eb.or([eb('enrollmentId', '=', enrolled.enrollment.id), eb('videoId', '=', otherVideoId)]),
      )
      .execute();
    expect(rows).toHaveLength(0);
  });

  it('answers validation_failed for a malformed video id', async () => {
    expectProblem(await report('nope', 0), 'validation_failed');
  });
});
