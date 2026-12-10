import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { inject } from 'vitest';
import { createTestApp, loginAs, type LoggedIn, type TestApp } from '../../../test/app.js';
import { expectContract, leakedFields } from '../../../test/contract.js';
import { factories, type Factories } from '../../../test/factories.js';
import { expectProblem } from '../../../test/problem.js';
import { putObject } from '../../../test/storage.js';

// Tests the video player data: GET /v1/videos/:videoId/playback (playback.service.ts).
// Integration test: it starts the real API with a real database, Valkey and MinIO (in Docker, see createTestApp).
// It calls the API like a browser and checks the answer. Docker must be running.
// "@critical" at the end of a test name: this test also runs in CI on every push (pnpm test:critical).

describe('GET /v1/videos/{videoId}/playback', () => {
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

  /** Calls the playback API as the learner. */
  const playback = (videoId: string) => learner.agent.get(`/v1/videos/${videoId}/playback`);

  // A published course with one video (quiz at 30 s), the learner enrolled.
  const enrolledVideo = async (video: { durationSeconds?: number } = {}) => {
    const tree = await f.courseTree({ chapters: [{ videos: [{ quizzesAt: [30], ...video }] }] });
    const enrollment = await f.enrollment(learner.user.id, tree.course.id);
    const first = tree.chapters[0]?.videos[0];
    if (!first) throw new Error('tree has no video');
    return { video: first, quiz: first.quizzes[0], enrollment };
  };

  it('gives the resume point, credit and quiz markers of an enrolled learner', async () => {
    const { video, quiz, enrollment } = await enrolledVideo();
    const fresh = expectContract(await playback(video.id), 'learnerGetPlayback');
    expect(fresh).toMatchObject({
      videoId: video.id,
      durationSeconds: 60,
      resumeAt: 0,
      creditedSeconds: 0,
      completed: false,
      quizMarkers: [{ quizId: quiz?.id, atSecond: 30, submitted: false }],
    });
    expect(leakedFields(fresh)).toEqual([]);

    await f.progress(enrollment.id, video.id, {
      lastPosition: 42.5,
      creditedSeconds: 55,
      completedAt: new Date(),
    });
    if (quiz) await f.attempt(enrollment.id, quiz, { score: 0, passed: false });
    const later = expectContract(await playback(video.id), 'learnerGetPlayback');
    expect(later).toMatchObject({
      resumeAt: 42.5,
      creditedSeconds: 55,
      completed: true,
      quizMarkers: [{ quizId: quiz?.id, atSecond: 30, submitted: true }],
    });
  });

  it.each([
    [60, 900],
    [1200, 2400],
  ])('signs a %s s video for the public host, valid %s s', async (durationSeconds, seconds) => {
    const { video } = await enrolledVideo({ durationSeconds });
    const body = expectContract(await playback(video.id), 'learnerGetPlayback');
    const url = new URL(body.url);
    expect(url.host).toBe(new URL(inject('storage').publicEndpoint).host);
    expect(url.searchParams.get('X-Amz-Expires')).toBe(String(seconds));
    expect(Date.parse(body.expiresAt)).toBe(t.clock.now().getTime() + seconds * 1000);
    await putObject(video.storageKey ?? '');
    expect((await fetch(body.url)).status).toBe(200);
  });

  it('refuses a learner not enrolled with 403 not_enrolled @critical', async () => {
    const tree = await f.courseTree();
    expectProblem(await playback(tree.chapters[0]?.videos[0]?.id ?? ''), 'not_enrolled');
  });

  it.each([
    ['a draft course', { status: 'draft' }, true],
    ['an archived course without enrolment', { status: 'archived' }, false],
    ['a deleted course', { deletedAt: new Date() }, true],
  ])('answers 404 video_not_found for a video of %s @critical', async (_, course, enrol) => {
    const tree = await f.courseTree(course);
    if (enrol) await f.enrollment(learner.user.id, tree.course.id);
    expectProblem(await playback(tree.chapters[0]?.videos[0]?.id ?? ''), 'video_not_found');
  });

  it.each([
    ['not ready', { status: 'processing', durationSeconds: null }],
    ['deleted', { deletedAt: new Date() }],
  ])('answers 404 video_not_found for a video %s', async (_, video) => {
    const tree = await f.courseTree({ chapters: [{ videos: [{}, video] }] });
    await f.enrollment(learner.user.id, tree.course.id);
    expectProblem(await playback(tree.chapters[0]?.videos[1]?.id ?? ''), 'video_not_found');
  });

  it('answers validation_failed for a malformed id', async () => {
    expectProblem(await playback('nope'), 'validation_failed');
  });
});
