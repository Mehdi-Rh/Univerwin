import { randomUUID } from 'node:crypto';
import { sql } from 'kysely';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, loginAs, type LoggedIn, type TestApp } from '../../../test/app.js';
import { expectContract, leakedFields } from '../../../test/contract.js';
import { factories, type Factories, type Quiz } from '../../../test/factories.js';
import { expectProblem } from '../../../test/problem.js';
import { certificateJobId, CertificateQueue } from '../certificates/certificate.queue.js';

describe('learner quizzes', () => {
  let t: TestApp;
  let f: Factories;
  let learner: LoggedIn;
  let admin: LoggedIn;

  beforeAll(async () => {
    t = await createTestApp();
    f = factories(t.db);
    learner = await loginAs(t, 'learner');
    admin = await loginAs(t, 'admin');
  });

  afterAll(() => t.close());

  type AnswerBody = { questionId: string; optionIds: string[] }[];

  const getQuiz = (quizId: string) => learner.agent.get(`/v1/quizzes/${quizId}`);
  const minutesAgo = (minutes: number) =>
    new Date(t.clock.now().getTime() - minutes * 60_000).toISOString();
  const submit = (
    quizId: string,
    answers: AnswerBody,
    key: string = randomUUID(),
    startedAt = minutesAgo(1),
  ) =>
    learner.agent
      .post(`/v1/quizzes/${quizId}/attempts`)
      .set('Idempotency-Key', key)
      .send({ startedAt, answers });
  const answersOf = (quiz: Quiz, correct: boolean): AnswerBody =>
    quiz.questions.map((q) => ({
      questionId: q.id,
      optionIds: q.options.filter((o) => o.isCorrect === correct).map((o) => o.id),
    }));
  const attempts = (quizId: string) =>
    t.db.selectFrom('quizAttempts').selectAll().where('quizId', '=', quizId).execute();

  // A published course with one video and its in-video quiz at 30 s, the learner enrolled.
  const enrolledQuiz = async () => {
    const tree = await f.courseTree({ chapters: [{ videos: [{ quizzesAt: [30] }] }] });
    const enrollment = await f.enrollment(learner.user.id, tree.course.id);
    const video = tree.chapters[0]?.videos[0];
    const quiz = video?.quizzes[0];
    if (!video || !quiz) throw new Error('tree has no quiz');
    return { quiz, video, enrollment };
  };

  // One chapter: one video then a required end quiz, the learner enrolled.
  const enrolledEndQuiz = async () => {
    const tree = await f.courseTree({ chapters: [{ videos: [{}], endQuiz: true }] });
    const enrollment = await f.enrollment(learner.user.id, tree.course.id);
    const chapter = tree.chapters[0];
    const video = chapter?.videos[0];
    const quiz = chapter?.endQuiz;
    if (!video || !quiz) throw new Error('tree has no end quiz');
    return { quiz, video, enrollment };
  };

  describe('GET /v1/quizzes/{quizId}', () => {
    it('gives the questions and options in order, without correctness, and my best score', async () => {
      const { quiz, enrollment } = await enrolledQuiz();
      const second = await f.question(quiz.id, {
        prompt: 'Second?',
        options: [
          { label: 'A', isCorrect: true },
          { label: 'B', isCorrect: true },
          { label: 'C', isCorrect: false },
        ],
      });
      const body = expectContract(await getQuiz(quiz.id), 'learnerGetQuiz');
      expect(body).toEqual({
        id: quiz.id,
        title: quiz.title,
        placement: 'in_video',
        videoId: quiz.videoId,
        atSecond: 30,
        required: true,
        passScore: 70,
        bestScore: null,
        passed: false,
        questions: [quiz.questions[0], second].map((q) => ({
          id: q?.id,
          prompt: q?.prompt,
          options: q?.options.map((o) => ({ id: o.id, label: o.label })),
        })),
      });

      await f.attempt(enrollment.id, quiz, { score: 50, passed: false });
      expect(expectContract(await getQuiz(quiz.id), 'learnerGetQuiz')).toMatchObject({
        bestScore: 50,
        passed: false,
      });
    });

    it.each([
      ['an unknown quiz', () => Promise.resolve(randomUUID())],
      [
        'a quiz of a draft course',
        async () =>
          (await f.courseTree({ status: 'draft', publishedAt: null })).chapters[0]?.endQuiz?.id ??
          '',
      ],
      [
        'a quiz on a video not ready yet',
        async () => {
          const tree = await f.courseTree({
            chapters: [{ videos: [{ status: 'processing', quizzesAt: [30] }] }],
          });
          await f.enrollment(learner.user.id, tree.course.id);
          return tree.chapters[0]?.videos[0]?.quizzes[0]?.id ?? '';
        },
      ],
    ])('answers 404 quiz_not_found for %s', async (_, quizId) => {
      expectProblem(await getQuiz(await quizId()), 'quiz_not_found');
    });

    it('answers 422 validation_failed on a non-UUID id', async () => {
      expectProblem(await getQuiz('nope'), 'validation_failed');
    });

    it('opens the end quiz once the chapter video is completed', async () => {
      const { quiz, video, enrollment } = await enrolledEndQuiz();
      await f.progress(enrollment.id, video.id, { completedAt: new Date() });
      expect(expectContract(await getQuiz(quiz.id), 'learnerGetQuiz').placement).toBe(
        'chapter_end',
      );
    });
  });

  describe('POST /v1/quizzes/{quizId}/attempts', () => {
    it('scores right answers on the server and saves the attempt with its snapshot', async () => {
      const { quiz, enrollment } = await enrolledQuiz();
      const startedAt = minutesAgo(2);
      const res = await submit(quiz.id, answersOf(quiz, true), randomUUID(), startedAt);
      expect(res.status).toBe(201);
      const body = expectContract(res, 'learnerSubmitAttempt');
      const question = quiz.questions[0];
      expect(body).toEqual({
        attemptId: expect.any(String) as string,
        score: 100,
        passed: true,
        bestScore: 100,
        questions: [{ questionId: question?.id, correct: true }],
      });

      const [row] = await attempts(quiz.id);
      expect(row).toMatchObject({
        id: body.attemptId,
        enrollmentId: enrollment.id,
        score: 100,
        passed: true,
        startedAt: new Date(startedAt),
        submittedAt: t.clock.now(),
        snapshot: {
          quizTitle: quiz.title,
          passScore: 70,
          required: true,
          questions: [
            {
              questionId: question?.id,
              prompt: question?.prompt,
              options: question?.options.map((o) => ({
                optionId: o.id,
                label: o.label,
                isCorrect: o.isCorrect,
              })),
              selectedOptionIds: answersOf(quiz, true)[0]?.optionIds,
              correct: true,
            },
          ],
        },
      });
      const updated = await t.db
        .selectFrom('enrollments')
        .select('lastActivityAt')
        .where('id', '=', enrollment.id)
        .executeTakeFirstOrThrow();
      expect(updated.lastActivityAt).toEqual(t.clock.now());
    });

    it('clamps startedAt to 24 h before the submit (audit only)', async () => {
      const { quiz } = await enrolledQuiz();
      await submit(quiz.id, answersOf(quiz, true), randomUUID(), minutesAgo(3 * 24 * 60));
      const [row] = await attempts(quiz.id);
      expect(row?.startedAt).toEqual(new Date(t.clock.now().getTime() - 24 * 60 * 60_000));
    });

    it.each([
      ['missing', undefined],
      ['not a UUID', 'not-a-uuid'],
    ])('answers 422 validation_failed when Idempotency-Key is %s', async (_, key) => {
      const { quiz } = await enrolledQuiz();
      let call = learner.agent.post(`/v1/quizzes/${quiz.id}/attempts`);
      if (key) call = call.set('Idempotency-Key', key);
      const res = await call.send({ startedAt: minutesAgo(1), answers: answersOf(quiz, true) });
      const problem = expectProblem(res, 'validation_failed');
      expect(problem.errors?.map((e) => e.path)).toEqual(['header.Idempotency-Key']);
      expect(await attempts(quiz.id)).toHaveLength(0);
    });

    it('answers 422 validation_failed on an empty answer list', async () => {
      const { quiz } = await enrolledQuiz();
      expectProblem(await submit(quiz.id, []), 'validation_failed');
    });

    describe('answers_mismatch @critical', () => {
      it.each([
        [
          'a missing question',
          (quiz: Quiz) => answersOf(quiz, true).slice(1),
          [{ prompt: 'Second?' }],
        ],
        [
          'an option from another quiz',
          (quiz: Quiz, other: Quiz) => [
            {
              questionId: quiz.questions[0]?.id ?? '',
              optionIds: [other.questions[0]?.options[0]?.id ?? ''],
            },
          ],
          [],
        ],
      ])('answers 422 for %s and saves nothing', async (_, answers, extra) => {
        const { quiz } = await enrolledQuiz();
        for (const spec of extra) quiz.questions.push(await f.question(quiz.id, spec));
        const { quiz: other } = await enrolledQuiz();
        expectProblem(await submit(quiz.id, answers(quiz, other)), 'answers_mismatch');
        expect(await attempts(quiz.id)).toHaveLength(0);
      });
    });

    describe('Idempotency-Key @critical', () => {
      it('same key and body twice → one attempt and the same response', async () => {
        const { quiz } = await enrolledQuiz();
        const key = randomUUID();
        const first = await submit(quiz.id, answersOf(quiz, true), key, minutesAgo(1));
        const second = await submit(quiz.id, answersOf(quiz, true), key, minutesAgo(1));
        expect(second.status).toBe(201);
        expect(expectContract(second, 'learnerSubmitAttempt')).toEqual(
          expectContract(first, 'learnerSubmitAttempt'),
        );
        expect(await attempts(quiz.id)).toHaveLength(1);
      });

      it('same key with another body → 409 idempotency_key_reused', async () => {
        const { quiz } = await enrolledQuiz();
        const key = randomUUID();
        await submit(quiz.id, answersOf(quiz, true), key);
        expectProblem(await submit(quiz.id, answersOf(quiz, false), key), 'idempotency_key_reused');
        expect(await attempts(quiz.id)).toHaveLength(1);
      });
    });

    it('retake: the best score is the highest, a later lower score does not lower it', async () => {
      const { quiz } = await enrolledQuiz();
      expectContract(await submit(quiz.id, answersOf(quiz, true)), 'learnerSubmitAttempt');
      const lower = expectContract(
        await submit(quiz.id, answersOf(quiz, false)),
        'learnerSubmitAttempt',
      );
      expect(lower).toMatchObject({ score: 0, passed: false, bestScore: 100 });
      expect(expectContract(await getQuiz(quiz.id), 'learnerGetQuiz')).toMatchObject({
        bestScore: 100,
        passed: true,
      });
      expect(await attempts(quiz.id)).toHaveLength(2);
    });

    it('enqueues the certificate check when a required quiz is passed', async () => {
      const { quiz, video, enrollment } = await enrolledEndQuiz();
      await f.progress(enrollment.id, video.id, { completedAt: new Date() });
      const queue = t.app.get(CertificateQueue).queue;
      await submit(quiz.id, answersOf(quiz, false));
      expect(await queue.getJob(certificateJobId(enrollment.id))).toBeUndefined();
      await submit(quiz.id, answersOf(quiz, true));
      expect(await queue.getJob(certificateJobId(enrollment.id))).toBeDefined();
    });

    it('editing the question afterwards leaves the snapshot unchanged @critical', async () => {
      const { quiz } = await enrolledQuiz();
      const res = await submit(quiz.id, answersOf(quiz, true));
      const { attemptId } = expectContract(res, 'learnerSubmitAttempt');
      const snapshotText = async () =>
        (
          await t.db
            .selectFrom('quizAttempts')
            .select(sql<string>`snapshot::text`.as('text'))
            .where('id', '=', attemptId)
            .executeTakeFirstOrThrow()
        ).text;
      const before = await snapshotText();
      const edit = await admin.agent.patch(`/admin/v1/questions/${quiz.questions[0]?.id}`).send({
        prompt: 'Rewritten?',
        options: [
          { label: 'New right', isCorrect: true },
          { label: 'New wrong', isCorrect: false },
        ],
      });
      expect(edit.status).toBe(200);
      expect(await snapshotText()).toBe(before);
      expect(before).toContain(quiz.questions[0]?.prompt);
    });
  });

  describe('answers never leave the server (R-AU-05) @critical', () => {
    it('no isCorrect and no correct option id in the quiz GET or the POST result', async () => {
      const { quiz } = await enrolledQuiz();
      const got = expectContract(await getQuiz(quiz.id), 'learnerGetQuiz');
      const posted = expectContract(
        await submit(quiz.id, answersOf(quiz, false)),
        'learnerSubmitAttempt',
      );
      const correctIds = answersOf(quiz, true).flatMap((a) => a.optionIds);
      expect(leakedFields(got)).toEqual([]);
      expect(leakedFields(posted)).toEqual([]);
      expect(JSON.stringify(got)).not.toMatch(/correct/i);
      for (const id of correctIds) expect(JSON.stringify(posted)).not.toContain(id);
    });
  });

  describe('learner data isolation @critical', () => {
    it('refuses a learner not enrolled with 403 not_enrolled on GET and submit', async () => {
      const tree = await f.courseTree({ chapters: [{ videos: [{ quizzesAt: [30] }] }] });
      const quiz = tree.chapters[0]?.videos[0]?.quizzes[0];
      if (!quiz) throw new Error('tree has no quiz');
      expectProblem(await getQuiz(quiz.id), 'not_enrolled');
      expectProblem(await submit(quiz.id, answersOf(quiz, true)), 'not_enrolled');
      expect(await attempts(quiz.id)).toHaveLength(0);
    });

    it('an enrolment in another course does not open this quiz', async () => {
      await enrolledQuiz();
      const tree = await f.courseTree({ chapters: [{ videos: [{ quizzesAt: [30] }] }] });
      const quiz = tree.chapters[0]?.videos[0]?.quizzes[0];
      if (!quiz) throw new Error('tree has no quiz');
      expectProblem(await submit(quiz.id, answersOf(quiz, true)), 'not_enrolled');
    });
  });

  describe('quiz_locked @critical', () => {
    it('refuses the end quiz before the last video is completed, on GET and submit', async () => {
      const { quiz, video, enrollment } = await enrolledEndQuiz();
      await f.progress(enrollment.id, video.id, { creditedSeconds: 30 });
      expectProblem(await getQuiz(quiz.id), 'quiz_locked');
      expectProblem(await submit(quiz.id, answersOf(quiz, true)), 'quiz_locked');
      expect(await attempts(quiz.id)).toHaveLength(0);
    });
  });
});
