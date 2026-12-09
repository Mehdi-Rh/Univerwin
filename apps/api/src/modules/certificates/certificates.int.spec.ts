import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../../../test/app.js';
import { expectContract } from '../../../test/contract.js';
import { factories, type CourseTree, type Factories } from '../../../test/factories.js';
import { expectProblem } from '../../../test/problem.js';
import { CertificateProcessor } from './certificate.processor.js';
import { certificateJobId, CertificateQueue } from './certificate.queue.js';
import { CertificatesService } from './certificates.service.js';

const CODE = /^[A-Z2-7]{12}$/;

describe('certificates: issue job and public check', () => {
  let t: TestApp;
  let f: Factories;
  let processor: CertificateProcessor;
  let service: CertificatesService;
  let queue: CertificateQueue;

  beforeAll(async () => {
    t = await createTestApp();
    f = factories(t.db);
    processor = new CertificateProcessor(t.db, t.clock);
    service = t.app.get(CertificatesService);
    queue = t.app.get(CertificateQueue);
  });

  afterAll(() => t.close());

  // A learner who completed every video and passed every quiz of a default course tree.
  const completedEnrollment = async (name = 'Ada Lovelace') => {
    const learner = await f.user({ name });
    const tree = await f.courseTree({ title: 'Intro to Kysely' });
    const enrollment = await f.enrollment(learner.id, tree.course.id);
    for (const chapter of tree.chapters) {
      for (const video of chapter.videos) {
        await f.progress(enrollment.id, video.id, { completedAt: new Date() });
        for (const quiz of video.quizzes) await f.attempt(enrollment.id, quiz);
      }
      if (chapter.endQuiz) await f.attempt(enrollment.id, chapter.endQuiz);
    }
    return { learner, tree, enrollment };
  };
  const certificatesOf = (enrollmentId: string) =>
    t.db.selectFrom('certificates').selectAll().where('enrollmentId', '=', enrollmentId).execute();
  const completedAtOf = async (enrollmentId: string) =>
    (
      await t.db
        .selectFrom('enrollments')
        .select('completedAt')
        .where('id', '=', enrollmentId)
        .executeTakeFirstOrThrow()
    ).completedAt;
  const issue = async () => {
    const done = await completedEnrollment();
    await processor.run(done.enrollment.id);
    const [certificate] = await certificatesOf(done.enrollment.id);
    if (!certificate) throw new Error('no certificate issued');
    return { ...done, certificate };
  };
  const check = (code: string) => request(t.server).get(`/v1/certificates/${code}`);
  const endQuizOf = (tree: CourseTree) => tree.chapters[0]?.endQuiz;

  it('eligible enrolment → job → one certificate, readable on the public page @critical', async () => {
    const { enrollment } = await completedEnrollment();
    await service.checkAndEnqueue(enrollment.id);
    const job = await queue.queue.getJob(certificateJobId(enrollment.id));
    expect(job?.data).toEqual({ enrollmentId: enrollment.id });
    await processor.run(job?.data.enrollmentId ?? '');
    await job?.remove();

    const certificates = await certificatesOf(enrollment.id);
    expect(certificates).toHaveLength(1);
    expect(certificates[0]?.code).toMatch(CODE);
    expect(certificates[0]?.issuedAt).toEqual(t.clock.now());
    expect(await completedAtOf(enrollment.id)).toEqual(t.clock.now());

    const res = await check(certificates[0]?.code ?? '');
    expect(res.status).toBe(200);
    expect(expectContract(res, 'publicGetCertificate')).toEqual({
      holderName: 'Ada Lovelace',
      courseTitle: 'Intro to Kysely',
      issuedAt: t.clock.now().toISOString(),
    });
  });

  it('accepts the code with dashes and in lower case', async () => {
    const { code } = (await issue()).certificate;
    const dashed = `${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8)}`;
    for (const given of [dashed, dashed.toLowerCase(), code.toLowerCase()]) {
      expectContract(await check(given), 'publicGetCertificate');
    }
  });

  it('enqueues one job when the check runs twice', async () => {
    const { enrollment } = await completedEnrollment();
    await service.checkAndEnqueue(enrollment.id);
    await service.checkAndEnqueue(enrollment.id);
    const jobs = (await queue.queue.getJobs(['waiting', 'delayed', 'active'])).filter(
      (job) => job.id === certificateJobId(enrollment.id),
    );
    expect(jobs).toHaveLength(1);
    await jobs[0]?.remove();
  });

  it('does not enqueue for an enrolment that is not eligible', async () => {
    const learner = await f.user();
    const enrollment = await f.enrollment(learner.id, (await f.courseTree()).course.id);
    await service.checkAndEnqueue(enrollment.id);
    expect(await queue.queue.getJob(certificateJobId(enrollment.id))).toBeUndefined();
  });

  it('job run twice, in a row or at once, still issues one certificate @critical', async () => {
    const { enrollment, certificate } = await issue();
    const firstCompletedAt = await completedAtOf(enrollment.id);
    t.clock.advance(60_000);
    await processor.run(enrollment.id);
    expect(await certificatesOf(enrollment.id)).toEqual([certificate]);
    expect(await completedAtOf(enrollment.id)).toEqual(firstCompletedAt);

    const other = await completedEnrollment();
    await Promise.all([processor.run(other.enrollment.id), processor.run(other.enrollment.id)]);
    expect(await certificatesOf(other.enrollment.id)).toHaveLength(1);
  });

  it('issues nothing when the enrolment is no longer eligible at job time', async () => {
    const { tree, enrollment } = await completedEnrollment();
    await service.checkAndEnqueue(enrollment.id);
    // A required quiz added after the check: the job sees a course that is not finished.
    await f.quiz((await f.chapter(tree.course.id)).id);
    await processor.run(enrollment.id);
    await (await queue.queue.getJob(certificateJobId(enrollment.id)))?.remove();
    expect(await certificatesOf(enrollment.id)).toEqual([]);
    expect(await completedAtOf(enrollment.id)).toBeNull();
  });

  it('issues nothing when a required quiz was failed', async () => {
    const learner = await f.user();
    const tree = await f.courseTree({ chapters: [{ videos: [], endQuiz: true }] });
    const enrollment = await f.enrollment(learner.id, tree.course.id);
    const endQuiz = endQuizOf(tree);
    if (!endQuiz) throw new Error('no end quiz');
    await f.attempt(enrollment.id, endQuiz, { score: 0, passed: false });
    await processor.run(enrollment.id);
    expect(await certificatesOf(enrollment.id)).toEqual([]);
  });

  it('public response has no email or user id @critical', async () => {
    const { learner, enrollment, certificate } = await issue();
    const res = await check(certificate.code);
    expect(res.status).toBe(200);
    expect(Object.keys(res.body as object).sort()).toEqual([
      'courseTitle',
      'holderName',
      'issuedAt',
    ]);
    for (const secret of [learner.email, learner.id, enrollment.id, certificate.id]) {
      expect(res.text).not.toContain(secret);
    }
  });

  it('two codes in a row are not sequential @critical', async () => {
    const first = (await issue()).certificate.code;
    const second = (await issue()).certificate.code;
    expect(first).toMatch(CODE);
    expect(second).toMatch(CODE);
    expect(second.slice(0, 11)).not.toBe(first.slice(0, 11));
  });

  it('keeps the certificate of a deleted course (never revoked)', async () => {
    const { tree, certificate } = await issue();
    await t.db
      .updateTable('courses')
      .set({ deletedAt: new Date() })
      .where('id', '=', tree.course.id)
      .execute();
    expect(expectContract(await check(certificate.code), 'publicGetCertificate').courseTitle).toBe(
      'Intro to Kysely',
    );
  });

  it('answers 404 certificate_not_found for an unknown code', async () => {
    const res = await check('AAAA-BBBB-CCCC');
    expect(res.status).toBe(404);
    expectProblem(res, 'certificate_not_found');
  });

  it.each(['ABCDEFGHIJK', 'ABCDEFGHIJKLM', 'ABCDEFGHIJK1', 'ABCD-EFGH-IJK0', 'ABCD_EFGH_IJKL'])(
    'answers 422 validation_failed for the malformed code %s',
    async (code) => {
      const res = await check(code);
      expect(res.status).toBe(422);
      expectProblem(res, 'validation_failed');
    },
  );
});
