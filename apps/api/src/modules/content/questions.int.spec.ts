import { sql } from 'kysely';
import type TestAgent from 'supertest/lib/agent.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, loginAs, type TestApp } from '../../../test/app.js';
import { expectContract } from '../../../test/contract.js';
import { factories, type Factories } from '../../../test/factories.js';
import { expectProblem } from '../../../test/problem.js';

const missingId = '0193a000-0000-7000-8000-00000000dead';

const twoOptions = [
  { label: 'Right', isCorrect: true },
  { label: 'Wrong', isCorrect: false },
];

describe('admin questions', () => {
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
  const create = (quizId: string, body: object) =>
    admin.post(`/admin/v1/quizzes/${quizId}/questions`).send(body);
  const reorder = (quizId: string, questionIds: string[]) =>
    admin.put(`/admin/v1/quizzes/${quizId}/question-order`).send({ questionIds });
  const update = (questionId: string | undefined, body: object) =>
    admin.patch(`/admin/v1/questions/${questionId}`).send(body);
  const emptyQuiz = async () => f.quiz((await f.chapter((await f.course()).id)).id, {}, []);
  const snapshotText = async (attemptId: string) =>
    (
      await t.db
        .selectFrom('quizAttempts')
        .select(sql<string>`snapshot::text`.as('text'))
        .where('id', '=', attemptId)
        .executeTakeFirstOrThrow()
    ).text;

  it('builds a quiz: in-video at 30 s, two questions, reorder, edit, delete', async () => {
    const { course, chapters } = await f.courseTree({ chapters: [{}] });
    const chapter = chapters[0];
    const quiz = expectContract(
      await admin.post(`/admin/v1/chapters/${chapter?.id}/quizzes`).send({
        title: 'Checkpoint',
        placement: 'in_video',
        videoId: chapter?.videos[0]?.id,
        atSecond: 30,
        passScore: 70,
        required: true,
      }),
      'adminCreateQuiz',
    );

    const first = await create(quiz.id, { prompt: 'First?', options: twoOptions });
    expect(first.status).toBe(201);
    const a = expectContract(first, 'adminCreateQuestion');
    expect(a).toMatchObject({ prompt: 'First?', options: twoOptions });
    const b = expectContract(
      await create(quiz.id, {
        prompt: 'Second?',
        options: [...twoOptions, { label: 'Also right', isCorrect: true }],
      }),
      'adminCreateQuestion',
    );
    const questionsOf = async () => (await treeOf(course.id))[0]?.quizzes[0]?.questions ?? [];
    expect((await questionsOf()).map(({ id }) => id)).toEqual([a.id, b.id]);

    const reordered = await reorder(quiz.id, [b.id, a.id]);
    expect(reordered.status).toBe(204);
    expectContract(reordered, 'adminReorderQuestions');
    expect((await questionsOf()).map(({ id }) => id)).toEqual([b.id, a.id]);

    const edited = expectContract(
      await update(a.id, { prompt: 'First, reworded?', options: twoOptions.slice().reverse() }),
      'adminUpdateQuestion',
    );
    expect(edited).toMatchObject({ id: a.id, prompt: 'First, reworded?' });
    expect(edited.options.map(({ label }) => label)).toEqual(['Wrong', 'Right']);
    expect((await questionsOf())[1]).toEqual(edited);

    const deleted = await admin.delete(`/admin/v1/questions/${b.id}`);
    expect(deleted.status).toBe(204);
    expectContract(deleted, 'adminDeleteQuestion');
    expect((await questionsOf()).map(({ id }) => id)).toEqual([a.id]);
  });

  describe('create', () => {
    it('refuses one option, zero correct options and more than ten options with 422', async () => {
      const quiz = await emptyQuiz();
      const one = await create(quiz.id, { prompt: 'Q?', options: twoOptions.slice(0, 1) });
      expect(expectProblem(one, 'validation_failed').errors?.[0]?.path).toBe('body.options');
      const noneRight = twoOptions.map((option) => ({ ...option, isCorrect: false }));
      const zero = await create(quiz.id, { prompt: 'Q?', options: noneRight });
      expect(expectProblem(zero, 'validation_failed').errors?.[0]?.path).toBe('body.options');
      const eleven = Array.from({ length: 11 }, (_, i) => ({ label: `${i}`, isCorrect: true }));
      expectProblem(await create(quiz.id, { prompt: 'Q?', options: eleven }), 'validation_failed');
      expectProblem(
        await create(quiz.id, { prompt: '', options: twoOptions }),
        'validation_failed',
      );
    });

    it('appends after the live questions, skipping deleted positions', async () => {
      const quiz = await f.quiz((await f.chapter((await f.course()).id)).id, {}, [{}, {}]);
      await t.db
        .updateTable('questions')
        .set({ deletedAt: new Date() })
        .where('id', '=', quiz.questions[1]?.id ?? '')
        .execute();
      const added = expectContract(
        await create(quiz.id, { prompt: 'New?', options: twoOptions }),
        'adminCreateQuestion',
      );
      const row = await t.db
        .selectFrom('questions')
        .select('position')
        .where('id', '=', added.id)
        .executeTakeFirstOrThrow();
      expect(row.position).toBe(1);
    });

    it('refuses a 51st question with limit_reached 409', async () => {
      const quiz = await f.quiz(
        (await f.chapter((await f.course()).id)).id,
        {},
        Array.from({ length: 50 }, () => ({})),
      );
      const res = await create(quiz.id, { prompt: 'One more?', options: twoOptions });
      expect(res.status).toBe(409);
      expectProblem(res, 'limit_reached');
    });

    it('answers quiz_not_found 404 for a missing, deleted or hidden quiz', async () => {
      const { chapters } = await f.courseTree();
      const ofDeletedVideo = chapters[0]?.videos[0]?.quizzes[0]?.id ?? '';
      await admin.delete(`/admin/v1/videos/${chapters[0]?.videos[0]?.id}`).expect(204);
      const deleted = await f.quiz(chapters[0]?.id ?? '', { deletedAt: new Date() });
      for (const quizId of [missingId, deleted.id, ofDeletedVideo]) {
        expectProblem(
          await create(quizId, { prompt: 'Q?', options: twoOptions }),
          'quiz_not_found',
        );
      }
    });
  });

  describe('question-order', () => {
    it('refuses a missing, repeated, deleted or foreign id with order_mismatch 422', async () => {
      const quiz = await f.quiz((await f.chapter((await f.course()).id)).id, {}, [{}, {}]);
      const [a, b] = quiz.questions.map(({ id }) => id) as [string, string];
      const foreign = (await f.quiz((await f.chapter((await f.course()).id)).id)).questions[0]?.id;
      const deleted = (await f.question(quiz.id)).id;
      await admin.delete(`/admin/v1/questions/${deleted}`).expect(204);
      for (const ids of [[a], [a, b, b], [a, b, deleted], [a, b, foreign ?? '']]) {
        const res = await reorder(quiz.id, ids);
        expect(res.status).toBe(422);
        expectProblem(res, 'order_mismatch');
      }
    });

    it('answers quiz_not_found 404 and validation_failed 422 for an empty list', async () => {
      expectProblem(await reorder(missingId, [missingId]), 'quiz_not_found');
      expectProblem(await reorder(missingId, []), 'validation_failed');
    });
  });

  describe('update', () => {
    it('soft-deletes the old options and inserts new rows', async () => {
      const quiz = await f.quiz((await f.chapter((await f.course()).id)).id);
      const question = quiz.questions[0];
      const oldIds = question?.options.map(({ id }) => id) ?? [];
      const edited = expectContract(
        await update(question?.id, { prompt: 'Again?', options: twoOptions }),
        'adminUpdateQuestion',
      );
      expect(edited.options.map(({ id }) => id).some((id) => oldIds.includes(id))).toBe(false);
      const old = await t.db
        .selectFrom('options')
        .select('deletedAt')
        .where('id', 'in', oldIds)
        .execute();
      expect(old.every(({ deletedAt }) => deletedAt !== null)).toBe(true);
      expect(old).toHaveLength(2);
    });

    it('refuses zero correct options with 422 and changes nothing', async () => {
      const quiz = await f.quiz((await f.chapter((await f.course()).id)).id);
      const question = quiz.questions[0];
      const noneRight = twoOptions.map((option) => ({ ...option, isCorrect: false }));
      const res = await update(question?.id, { prompt: 'Changed?', options: noneRight });
      expectProblem(res, 'validation_failed');
      const row = await t.db
        .selectFrom('questions')
        .select('prompt')
        .where('id', '=', question?.id ?? '')
        .executeTakeFirstOrThrow();
      expect(row.prompt).toBe(question?.prompt);
    });

    it('answers question_not_found 404 for a missing or deleted question', async () => {
      const quiz = await f.quiz((await f.chapter((await f.course()).id)).id);
      await admin.delete(`/admin/v1/questions/${quiz.questions[0]?.id}`).expect(204);
      for (const id of [missingId, quiz.questions[0]?.id]) {
        expectProblem(
          await update(id, { prompt: 'Q?', options: twoOptions }),
          'question_not_found',
        );
      }
    });
  });

  describe('delete', () => {
    it('answers 404 when deleted twice, 422 for a bad id', async () => {
      const quiz = await f.quiz((await f.chapter((await f.course()).id)).id);
      const id = quiz.questions[0]?.id;
      expect((await admin.delete(`/admin/v1/questions/${id}`)).status).toBe(204);
      expectProblem(await admin.delete(`/admin/v1/questions/${id}`), 'question_not_found');
      expectProblem(await admin.delete('/admin/v1/questions/nope'), 'validation_failed');
    });
  });

  describe('protected history (R-DB-08) @critical', () => {
    it('editing a question after an attempt leaves the snapshot unchanged', async () => {
      const { course, chapters } = await f.courseTree();
      const quiz = chapters[0]?.endQuiz;
      if (!quiz) throw new Error('tree not built');
      const learner = await f.user();
      const attempt = await f.attempt((await f.enrollment(learner.id, course.id)).id, quiz);
      const before = await snapshotText(attempt.id);

      const question = quiz.questions[0];
      const res = await update(question?.id, {
        prompt: 'A brand new prompt?',
        options: [
          { label: 'New right', isCorrect: true },
          { label: 'New wrong', isCorrect: false },
          { label: 'Another', isCorrect: false },
        ],
      });
      expectContract(res, 'adminUpdateQuestion');

      expect(await snapshotText(attempt.id)).toBe(before);
      expect(before).toContain(question?.prompt);
    });

    it('deleting a question after an attempt leaves the snapshot unchanged', async () => {
      const { course, chapters } = await f.courseTree();
      const quiz = chapters[0]?.endQuiz;
      if (!quiz) throw new Error('tree not built');
      const learner = await f.user();
      const attempt = await f.attempt((await f.enrollment(learner.id, course.id)).id, quiz);
      const before = await snapshotText(attempt.id);

      await admin.delete(`/admin/v1/questions/${quiz.questions[0]?.id}`).expect(204);

      expect(await snapshotText(attempt.id)).toBe(before);
    });
  });
});
