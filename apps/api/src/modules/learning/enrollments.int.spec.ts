import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, loginAs, type LoggedIn, type TestApp } from '../../../test/app.js';
import { expectContract, leakedFields } from '../../../test/contract.js';
import { factories, type CourseTree, type Factories } from '../../../test/factories.js';
import { expectProblem } from '../../../test/problem.js';
import { certificateJobId, CertificateQueue } from '../certificates/certificate.queue.js';

// Tests enrolment (POST /v1/courses/:courseId/enrollment) and "my courses" (GET /v1/me/courses).
// Integration test: it starts the real API with a real database, Valkey and MinIO (in Docker, see createTestApp).
// It calls the API like a browser and checks the answer. Docker must be running.
// "@critical" at the end of a test name: this test also runs in CI on every push (pnpm test:critical).

describe('learner enrolment and my courses', () => {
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

  /** Calls the enrolment API (as the learner, or as another user with `agent`). */
  const enroll = (courseId: string, agent = learner.agent) =>
    agent.post(`/v1/courses/${courseId}/enrollment`);
  /** Reads the enrolment rows of a user and a course straight from the database. */
  const enrollmentRows = (userId: string, courseId: string) =>
    t.db
      .selectFrom('enrollments')
      .selectAll()
      .where('userId', '=', userId)
      .where('courseId', '=', courseId)
      .execute();
  /** Makes the learner finish a whole course: every video completed and every quiz passed. */
  const completeAll = async (enrollmentId: string, tree: CourseTree) => {
    for (const chapter of tree.chapters) {
      for (const video of chapter.videos) {
        await f.progress(enrollmentId, video.id, { completedAt: new Date() });
        for (const quiz of video.quizzes) await f.attempt(enrollmentId, quiz);
      }
      if (chapter.endQuiz) await f.attempt(enrollmentId, chapter.endQuiz);
    }
  };

  describe('POST /v1/courses/{courseId}/enrollment', () => {
    it('is idempotent: twice → one row, same 200 body', async () => {
      const tree = await f.courseTree();
      const first = await enroll(tree.course.id);
      expect(first.status).toBe(200);
      const body = expectContract(first, 'learnerEnroll');
      expect(body.courseId).toBe(tree.course.id);
      const second = await enroll(tree.course.id);
      expect(second.status).toBe(200);
      expect(second.body).toEqual(first.body);
      expect(await enrollmentRows(learner.user.id, tree.course.id)).toHaveLength(1);
    });

    it('two enrolments at once still make one row', async () => {
      const tree = await f.courseTree();
      const [a, b] = await Promise.all([enroll(tree.course.id), enroll(tree.course.id)]);
      expect([a.status, b.status]).toEqual([200, 200]);
      expect(await enrollmentRows(learner.user.id, tree.course.id)).toHaveLength(1);
    });

    it('refuses an archived course with 409 course_not_published @critical', async () => {
      const archived = await f.courseTree({ status: 'archived' });
      expectProblem(await enroll(archived.course.id), 'course_not_published');
      expect(await enrollmentRows(learner.user.id, archived.course.id)).toHaveLength(0);
    });

    it.each([
      ['draft', { status: 'draft' }],
      ['deleted', { deletedAt: new Date() }],
    ])('answers 404 for a %s course', async (_, overrides) => {
      const course = await f.course(overrides);
      expectProblem(await enroll(course.id), 'course_not_found');
    });

    it('refuses a course id that is not a UUID with 422', async () => {
      expectProblem(await enroll('nope'), 'validation_failed');
    });
  });

  describe('GET /v1/me/courses', () => {
    it('lists my courses, most recent activity first, with %, next action and what is left', async () => {
      const me = await loginAs(t, 'learner');
      const older = await f.courseTree({ title: 'Older' });
      const newer = await f.courseTree({ title: 'Newer', status: 'archived' });
      const hidden = await f.courseTree({ title: 'Deleted', deletedAt: new Date() });
      await f.enrollment(me.user.id, older.course.id, {
        lastActivityAt: new Date('2026-11-01T00:00:00Z'),
      });
      const enrollment = await f.enrollment(me.user.id, newer.course.id, {
        lastActivityAt: new Date('2026-11-02T00:00:00Z'),
      });
      await f.enrollment(me.user.id, hidden.course.id);
      await f.enrollment(learner.user.id, older.course.id);
      const video = newer.chapters[0]?.videos[0];
      if (!video) throw new Error('bad tree');
      await f.progress(enrollment.id, video.id, { completedAt: new Date(), lastPosition: 60 });

      const first = expectContract(
        await me.agent.get('/v1/me/courses?limit=1'),
        'learnerListMyCourses',
      );
      expect(first.items[0]).toMatchObject({
        id: newer.course.id,
        status: 'archived',
        chapterCount: 1,
        totalDurationSeconds: 60,
        progressPercent: 33,
        remainingVideos: 0,
        remainingRequiredQuizzes: 2,
        lastActivityAt: '2026-11-02T00:00:00.000Z',
        completed: false,
        certificateCode: null,
        nextAction: { kind: 'quiz', quizId: video.quizzes[0]?.id },
      });
      const second = expectContract(
        await me.agent.get(`/v1/me/courses?limit=1&cursor=${first.nextCursor}`),
        'learnerListMyCourses',
      );
      expect(second.items.map((c) => c.id)).toEqual([older.course.id]);
      expect(second.items[0]).toMatchObject({ progressPercent: 0, remainingVideos: 1 });
      expect(second.nextCursor).toBeNull();
      expect(leakedFields([first, second])).toEqual([]);
    });

    it('enqueues the certificate job again for a completed course without one (D-07)', async () => {
      const me = await loginAs(t, 'learner');
      const tree = await f.courseTree();
      const enrollment = await f.enrollment(me.user.id, tree.course.id);
      await completeAll(enrollment.id, tree);
      const queue = t.app.get(CertificateQueue).queue;
      await queue.remove(certificateJobId(enrollment.id));

      const page = expectContract(await me.agent.get('/v1/me/courses'), 'learnerListMyCourses');
      expect(page.items[0]).toMatchObject({
        completed: true,
        progressPercent: 100,
        certificateCode: null,
      });
      expect(await queue.getJob(certificateJobId(enrollment.id))).toBeDefined();
      await queue.remove(certificateJobId(enrollment.id));
    });

    it('shows the certificate code once issued and enqueues nothing', async () => {
      const me = await loginAs(t, 'learner');
      const tree = await f.courseTree();
      const enrollment = await f.enrollment(me.user.id, tree.course.id);
      await completeAll(enrollment.id, tree);
      const certificate = await f.certificate(enrollment.id);

      const page = expectContract(await me.agent.get('/v1/me/courses'), 'learnerListMyCourses');
      expect(page.items[0]?.certificateCode).toBe(certificate.code);
      const queue = t.app.get(CertificateQueue).queue;
      expect(await queue.getJob(certificateJobId(enrollment.id))).toBeUndefined();
    });

    it.each(['limit=0', 'cursor=tampered'])('refuses ?%s with 422', async (query) => {
      expectProblem(await learner.agent.get(`/v1/me/courses?${query}`), 'validation_failed');
    });
  });
});
