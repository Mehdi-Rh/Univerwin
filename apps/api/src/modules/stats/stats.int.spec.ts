import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, loginAs, type LoggedIn, type TestApp } from '../../../test/app.js';
import { expectContract } from '../../../test/contract.js';
import {
  factories,
  type CourseTree,
  type Enrollment,
  type Factories,
  type Quiz,
  type User,
  type Video,
} from '../../../test/factories.js';
import { expectProblem } from '../../../test/problem.js';
import { newId } from '../../shared/db/uuid.js';

const DAY = 24 * 60 * 60 * 1000;
let createdAt = new Date('2999-01-01T00:00:00Z').getTime();

describe('admin stats', () => {
  let t: TestApp;
  let f: Factories;
  let admin: LoggedIn;

  beforeAll(async () => {
    t = await createTestApp();
    f = factories(t.db);
    admin = await loginAs(t, 'admin');
  });

  afterAll(() => t.close());

  const ago = (ms: number) => new Date(t.clock.now().getTime() - ms);
  // Newest courses of the whole run, so each one is on the first page of the global list.
  const newestCourse = () => new Date((createdAt += 1000));

  // A progress row as task 16 writes it: completed once the credit reaches 90 % (A-33).
  const watch = (enrollment: Enrollment, video: Video, credited: number, at: Date) =>
    f.progress(enrollment.id, video.id, {
      creditedSeconds: credited,
      lastPosition: credited,
      lastReportAt: at,
      completedAt: credited * 10 >= (video.durationSeconds ?? 0) * 9 ? at : null,
    });

  // An attempt whose 06a snapshot has question i right when `right[i]` (picks the right or a wrong option).
  const answer = (enrollment: Enrollment, quiz: Quiz, right: boolean[], at: Date) => {
    const questions = quiz.questions.map((q, i) => ({
      questionId: q.id,
      prompt: q.prompt,
      options: q.options.map((o) => ({ optionId: o.id, label: o.label, isCorrect: o.isCorrect })),
      selectedOptionIds: q.options.filter((o) => o.isCorrect === right[i]).map((o) => o.id),
      correct: right[i] === true,
    }));
    const score = Math.round((questions.filter((q) => q.correct).length * 100) / questions.length);
    return f.attempt(enrollment.id, quiz, {
      score,
      passed: score >= quiz.passScore,
      snapshot: JSON.stringify({
        quizTitle: quiz.title,
        passScore: quiz.passScore,
        required: quiz.required,
        questions,
      }),
      startedAt: new Date(at.getTime() - 60_000),
      submittedAt: at,
    });
  };

  const get = (url: string, query: Record<string, string | number> = {}) =>
    admin.agent.get(url).query(query);

  // Board 12 story: 3 chapters, 3 learners. Yacine finished, Sara stopped in chapter 2, Lina after chapter 1.
  describe('a cohort of 3 learners', () => {
    let tree: CourseTree;
    let endQuiz: Quiz;
    let yacine: User;
    let sara: User;
    let lina: User;

    beforeAll(async () => {
      tree = await f.courseTree({
        createdAt: newestCourse(),
        chapters: [
          { title: 'Introduction', videos: [{}] },
          { title: 'Les boucles', videos: [{ quizzesAt: [30] }, {}], endQuiz: true },
          { title: 'Fonctions', videos: [{}] },
        ],
      });
      const [intro, loops, functions] = tree.chapters;
      if (!intro || !loops || !functions) throw new Error('tree');
      endQuiz = await f.quiz(intro.id, { title: 'Quiz de fin' }, [
        { prompt: 'Une variable doit-elle être déclarée ?' },
        { prompt: "Que fait l'instruction break ?" },
      ]);
      const [v1] = intro.videos;
      const [v2, v3] = loops.videos;
      const [v4] = functions.videos;
      const inVideo = v2?.quizzes[0];
      const loopsEnd = loops.endQuiz;
      if (!v1 || !v2 || !v3 || !v4 || !inVideo || !loopsEnd) throw new Error('tree');

      yacine = await f.user({ name: 'Yacine Benali' });
      sara = await f.user({ name: 'Sara Amrani' });
      lina = await f.user({ name: 'Lina Cherif' });
      const [y, s, l] = await Promise.all(
        [
          [yacine, ago(DAY)],
          [sara, ago(2 * DAY)],
          [lina, ago(9 * DAY)],
        ].map(([user, at]) =>
          f.enrollment((user as User).id, tree.course.id, { lastActivityAt: at as Date }),
        ),
      );
      if (!y || !s || !l) throw new Error('enrollments');

      for (const video of [v1, v2, v3, v4]) await watch(y, video, 60, ago(DAY));
      await answer(y, endQuiz, [true, true], ago(DAY));
      await answer(y, inVideo, [true], ago(DAY));
      await answer(y, loopsEnd, [true], ago(DAY));

      await watch(s, v1, 60, ago(10 * DAY));
      await watch(s, v2, 35, ago(10 * DAY));
      await answer(s, endQuiz, [true, false], ago(10 * DAY));
      await answer(s, endQuiz, [true, true], ago(10 * DAY));
      await answer(s, inVideo, [true], ago(10 * DAY));
      await answer(s, loopsEnd, [false], ago(2 * DAY));

      await watch(l, v1, 60, ago(9 * DAY));
      await watch(l, v2, 10, ago(9 * DAY));
      await answer(l, endQuiz, [true, false], ago(9 * DAY));
      await answer(l, endQuiz, [true, true], ago(9 * DAY));
    });

    it('course list: enrolled, active 7 d, completion and best-score average', async () => {
      const res = await get('/admin/v1/courses', { limit: 100 });
      const body = expectContract(res, 'adminListCourses');
      expect(body.items.find((c) => c.id === tree.course.id)).toMatchObject({
        status: 'published',
        enrolled: 3,
        active7d: 2,
        completed: 1,
        completionRate: 33,
        // Best per (learner, quiz): 100,100,100 · 100,100,0 · 100 → 600 / 7.
        avgScore: 86,
      });
      // The summary spans every course of the shared test DB, so only its bounds are checked here.
      expect(body.summary.learners).toBeGreaterThanOrEqual(3);
      expect(body.summary.active7d).toBeLessThanOrEqual(body.summary.learners);
    });

    it('course stats: chapter completion, pass rates, most-missed question, drop-off', async () => {
      const res = await get(`/admin/v1/courses/${tree.course.id}/stats`);
      const body = expectContract(res, 'adminGetCourseStats');
      expect(body.enrolled).toBe(3);
      expect(body.chapters.map((c) => [c.title, c.completed, c.completionRate])).toEqual([
        ['Introduction', 3, 100],
        ['Les boucles', 1, 33],
        ['Fonctions', 1, 33],
      ]);
      expect(body.quizzes.map((q) => [q.attempted, q.passed, q.passRate])).toEqual([
        [3, 3, 100],
        [2, 2, 100],
        [2, 1, 50],
      ]);
      expect(body.quizzes[0]?.mostMissed).toEqual({
        questionId: endQuiz.questions[1]?.id,
        prompt: "Que fait l'instruction break ?",
        correctRate: 60,
      });
      expect(body.videos.map((v) => v.started)).toEqual([3, 3, 1, 1]);
      expect(body.videos[1]?.dropOff).toEqual([0, 1, 0, 0, 0, 1, 0, 0, 0, 1]);
    });

    it('drop-off buckets add up to the learners who started each video', async () => {
      const body = expectContract(
        await get(`/admin/v1/courses/${tree.course.id}/stats`),
        'adminGetCourseStats',
      );
      for (const video of body.videos) {
        expect(video.dropOff.reduce((sum, n) => sum + n, 0)).toBe(video.started);
      }
    });

    it.each([
      ['lastActivity', 'desc', ['Yacine Benali', 'Sara Amrani', 'Lina Cherif']],
      ['progress', 'asc', ['Lina Cherif', 'Sara Amrani', 'Yacine Benali']],
      ['name', 'asc', ['Lina Cherif', 'Sara Amrani', 'Yacine Benali']],
    ])('learners sorted by %s %s', async (sort, order, names) => {
      const res = await get(`/admin/v1/courses/${tree.course.id}/learners`, { sort, order });
      const body = expectContract(res, 'adminListCourseLearners');
      expect(body.items.map((l) => l.name)).toEqual(names);
    });

    it('learners list: progress %, quizzes passed / total, average best score', async () => {
      const body = expectContract(
        await get(`/admin/v1/courses/${tree.course.id}/learners`),
        'adminListCourseLearners',
      );
      expect(
        body.items.map((l) => [l.progressPercent, l.quizzesPassed, l.quizzesTotal, l.avgBestScore]),
      ).toEqual([
        [100, 3, 3, 100],
        // 3 of 7 items (floor, as the learner sees it); best scores 100, 100, 0.
        [42, 2, 3, 67],
        [28, 1, 3, 100],
      ]);
      expect(body.items[1]?.bestScores).toHaveLength(3);
      expect(body.items[1]?.lastActivityAt).toBe(ago(2 * DAY).toISOString());
    });

    it('learner detail: credited videos and attempts with the answers given', async () => {
      const res = await get(`/admin/v1/courses/${tree.course.id}/learners/${sara.id}`);
      const body = expectContract(res, 'adminGetCourseLearner');
      expect(body).toMatchObject({
        userId: sara.id,
        name: 'Sara Amrani',
        progressPercent: 42,
        completed: false,
        certificateCode: null,
      });
      expect(body.videos.map((v) => [v.creditedPercent, v.completed])).toEqual([
        [100, true],
        [58, false],
        [0, false],
        [0, false],
      ]);
      expect(body.attempts).toHaveLength(4);
      // Most recent first: the failed end-of-loops quiz, 2 days ago.
      expect(body.attempts[0]).toMatchObject({ score: 0, passed: false });
      const firstTry = body.attempts.at(-1);
      expect(firstTry?.questions.map((q) => q.correct)).toEqual([true, false]);
      expect(firstTry?.questions[1]?.options.filter((o) => o.selected)).toEqual([
        expect.objectContaining({ label: 'Wrong', isCorrect: false }),
      ]);
    });

    it('shows the certificate of a learner who finished', async () => {
      const enrollment = await t.db
        .selectFrom('enrollments')
        .select('id')
        .where('userId', '=', yacine.id)
        .where('courseId', '=', tree.course.id)
        .executeTakeFirstOrThrow();
      const certificate = await f.certificate(enrollment.id);
      const body = expectContract(
        await get(`/admin/v1/courses/${tree.course.id}/learners/${yacine.id}`),
        'adminGetCourseLearner',
      );
      expect(body).toMatchObject({ completed: true, certificateCode: certificate.code });
    });
  });

  describe('definitions', () => {
    const enrolled = async (tree: CourseTree, o: { lastActivityAt?: Date } = {}) =>
      f.enrollment((await f.user()).id, tree.course.id, o);
    const listed = async (courseId: string) => {
      const body = expectContract(
        await get('/admin/v1/courses', { limit: 100 }),
        'adminListCourses',
      );
      return body.items.find((c) => c.id === courseId);
    };
    const firstVideo = (tree: CourseTree) => tree.chapters[0]?.videos[0] as Video;
    const endQuizOf = (tree: CourseTree) => tree.chapters[0]?.endQuiz as Quiz;

    it('active 7 d counts only progress reports or attempts within 7 days (D-01)', async () => {
      const tree = await f.courseTree({ createdAt: newestCourse() });
      const reporter = await enrolled(tree);
      await watch(reporter, firstVideo(tree), 10, ago(7 * DAY - 60_000));
      const quizTaker = await enrolled(tree);
      await answer(quizTaker, endQuizOf(tree), [false], ago(60_000));
      // Enrolled today but only old progress: enrolment is not learning activity.
      const idle = await enrolled(tree, { lastActivityAt: t.clock.now() });
      await watch(idle, firstVideo(tree), 10, ago(8 * DAY));
      expect(await listed(tree.course.id)).toMatchObject({ enrolled: 3, active7d: 2 });

      t.clock.advance(2 * 60_000);
      expect(await listed(tree.course.id)).toMatchObject({ active7d: 1 });
    });

    it('average score takes each learner best score per quiz, not every attempt (D-03)', async () => {
      const tree = await f.courseTree({ createdAt: newestCourse() });
      const quiz = endQuizOf(tree);
      const retaker = await enrolled(tree);
      for (const right of [false, false, false, true]) await answer(retaker, quiz, [right], ago(0));
      const once = await enrolled(tree);
      await answer(once, quiz, [false], ago(0));
      // Every attempt would give 20; best per pair gives (100 + 0) / 2.
      expect(await listed(tree.course.id)).toMatchObject({ avgScore: 50 });
    });

    it('most-missed question comes from snapshots: a later edit or delete changes nothing (A-17)', async () => {
      const tree = await f.courseTree({ createdAt: newestCourse(), chapters: [{ videos: [{}] }] });
      const chapter = tree.chapters[0];
      if (!chapter) throw new Error('tree');
      const quiz = await f.quiz(chapter.id, {}, [{ prompt: 'Easy?' }, { prompt: 'Hard?' }]);
      const learner = await enrolled(tree);
      await answer(learner, quiz, [true, false], ago(0));
      await answer(learner, quiz, [true, true], ago(0));
      const statsUrl = `/admin/v1/courses/${tree.course.id}/stats`;
      const before = expectContract(await get(statsUrl), 'adminGetCourseStats');
      const hard = quiz.questions[1];
      expect(before.quizzes[0]?.mostMissed).toEqual({
        questionId: hard?.id,
        prompt: 'Hard?',
        correctRate: 50,
      });

      const edit = await admin.agent.patch(`/admin/v1/questions/${hard?.id}`).send({
        prompt: 'Edited later?',
        options: [
          { label: 'A', isCorrect: true },
          { label: 'B', isCorrect: false },
        ],
      });
      expect(edit.status).toBe(200);
      const easy = quiz.questions[0];
      expect((await admin.agent.delete(`/admin/v1/questions/${easy?.id}`)).status).toBe(204);
      const after = expectContract(await get(statsUrl), 'adminGetCourseStats');
      expect(after.quizzes[0]?.mostMissed).toEqual(before.quizzes[0]?.mostMissed);
    });

    it('breaks a most-missed tie by question order', async () => {
      const tree = await f.courseTree({ createdAt: newestCourse(), chapters: [{ videos: [{}] }] });
      const chapter = tree.chapters[0];
      if (!chapter) throw new Error('tree');
      const quiz = await f.quiz(chapter.id, {}, [{ prompt: 'First?' }, { prompt: 'Second?' }]);
      const learner = await enrolled(tree);
      await answer(learner, quiz, [false, true], ago(0));
      await answer(learner, quiz, [true, false], ago(0));
      const body = expectContract(
        await get(`/admin/v1/courses/${tree.course.id}/stats`),
        'adminGetCourseStats',
      );
      expect(body.quizzes[0]?.mostMissed).toMatchObject({ prompt: 'First?', correctRate: 50 });
    });

    it('gives null rates and empty buckets to a course nobody joined', async () => {
      const tree = await f.courseTree({ createdAt: newestCourse() });
      const body = expectContract(
        await get(`/admin/v1/courses/${tree.course.id}/stats`),
        'adminGetCourseStats',
      );
      expect(body.enrolled).toBe(0);
      expect(body.chapters[0]).toMatchObject({ completed: 0, completionRate: null });
      expect(body.quizzes[0]).toMatchObject({ attempted: 0, passRate: null, mostMissed: null });
      expect(body.videos[0]).toMatchObject({ started: 0, dropOff: new Array(10).fill(0) });
      expect(await listed(tree.course.id)).toMatchObject({
        enrolled: 0,
        completionRate: null,
        avgScore: null,
      });
    });

    it('filters the course list by status', async () => {
      const draft = await f.course({ status: 'draft', createdAt: newestCourse() });
      const res = await get('/admin/v1/courses', { status: 'draft', limit: 100 });
      const body = expectContract(res, 'adminListCourses');
      expect(body.items.every((c) => c.status === 'draft')).toBe(true);
      expect(body.items.map((c) => c.id)).toContain(draft.id);
    });

    it('keeps the 100 most recent attempts, newest first', async () => {
      const tree = await f.courseTree({ createdAt: newestCourse() });
      const learner = await f.user();
      const enrollment = await f.enrollment(learner.id, tree.course.id);
      for (let i = 0; i < 101; i += 1) {
        await answer(enrollment, endQuizOf(tree), [i !== 0], ago((101 - i) * 60_000));
      }
      const body = expectContract(
        await get(`/admin/v1/courses/${tree.course.id}/learners/${learner.id}`),
        'adminGetCourseLearner',
      );
      expect(body.attempts).toHaveLength(100);
      expect(body.attempts.every((a) => a.passed)).toBe(true);
      expect(body.attempts[0]?.submittedAt).toBe(ago(60_000).toISOString());
    });
  });

  describe('learners pagination', () => {
    let tree: CourseTree;
    const rows: { userId: string; name: string; progress: number; lastActivity: string }[] = [];

    beforeAll(async () => {
      tree = await f.courseTree({ chapters: [{ videos: [{}, {}] }] });
      const [first, second] = tree.chapters[0]?.videos ?? [];
      if (!first || !second) throw new Error('tree');
      // Ties on every key, so the id tie-break is what keeps pages apart.
      const specs = [
        ['Ana', 0, 2],
        ['Ana', 1, 1],
        ['Bob', 1, 2],
        ['Cleo', 2, 1],
        ['Dan', 0, 1],
      ] as const;
      for (const [name, completed, daysAgo] of specs) {
        const user = await f.user({ name });
        const at = ago(daysAgo * DAY);
        const enrollment = await f.enrollment(user.id, tree.course.id, { lastActivityAt: at });
        for (const video of [first, second].slice(0, completed)) {
          await watch(enrollment, video, 60, at);
        }
        rows.push({
          userId: user.id,
          name,
          progress: completed * 50,
          lastActivity: at.toISOString(),
        });
      }
    });

    const keyOf = { progress: 'progress', lastActivity: 'lastActivity', name: 'name' } as const;

    it.each([
      ['progress', 'asc'],
      ['progress', 'desc'],
      ['lastActivity', 'asc'],
      ['lastActivity', 'desc'],
      ['name', 'asc'],
      ['name', 'desc'],
    ] as const)('walks every learner once by %s %s, 2 per page', async (sort, order) => {
      const sign = order === 'asc' ? 1 : -1;
      const expected = [...rows]
        .sort((a, b) => {
          const x = a[keyOf[sort]];
          const y = b[keyOf[sort]];
          const byKey = x < y ? -1 : x > y ? 1 : 0;
          return sign * (byKey || (a.userId < b.userId ? -1 : 1));
        })
        .map((r) => r.userId);
      const seen: string[] = [];
      let cursor: string | null = null;
      do {
        const res = await get(`/admin/v1/courses/${tree.course.id}/learners`, {
          sort,
          order,
          limit: 2,
          ...(cursor ? { cursor } : {}),
        });
        const page = expectContract(res, 'adminListCourseLearners');
        seen.push(...page.items.map((l) => l.userId));
        cursor = page.nextCursor;
      } while (cursor);
      expect(seen).toEqual(expected);
    });

    it('refuses a cursor made for another sort key with 422', async () => {
      const url = `/admin/v1/courses/${tree.course.id}/learners`;
      const first = expectContract(
        await get(url, { sort: 'name', limit: 1 }),
        'adminListCourseLearners',
      );
      const res = await get(url, { sort: 'progress', cursor: first.nextCursor ?? '' });
      expect(expectProblem(res, 'validation_failed').errors?.[0]?.path).toBe('query.cursor');
    });
  });

  describe('errors', () => {
    it.each([
      ['sort=foo', { sort: 'foo' }, 'query.sort'],
      ['order=up', { order: 'up' }, 'query.order'],
      ['limit=101', { limit: 101 }, 'query.limit'],
    ])('learners list refuses %s with 422', async (_, query, path) => {
      const { course } = await f.courseTree();
      const res = await get(`/admin/v1/courses/${course.id}/learners`, query);
      expect(expectProblem(res, 'validation_failed').errors?.[0]?.path).toBe(path);
    });

    it.each([
      ['limit=101', { limit: 101 }, 'query.limit'],
      ['status=deleted', { status: 'deleted' }, 'query.status'],
    ])('course list refuses %s with 422', async (_, query, path) => {
      const res = await get('/admin/v1/courses', query);
      expect(expectProblem(res, 'validation_failed').errors?.[0]?.path).toBe(path);
    });

    it.each([
      ['stats', (id: string) => `/admin/v1/courses/${id}/stats`],
      ['learners', (id: string) => `/admin/v1/courses/${id}/learners`],
      ['learner', (id: string) => `/admin/v1/courses/${id}/learners/${newId()}`],
    ])('%s of an unknown or deleted course → 404 course_not_found', async (_, url) => {
      const deleted = await f.course({ deletedAt: new Date() });
      expectProblem(await get(url(newId())), 'course_not_found');
      expectProblem(await get(url(deleted.id)), 'course_not_found');
    });

    it('learner detail of someone not enrolled → 404 learner_not_found', async () => {
      const { course } = await f.courseTree();
      const stranger = await f.user();
      const res = await get(`/admin/v1/courses/${course.id}/learners/${stranger.id}`);
      expectProblem(res, 'learner_not_found');
    });

    it('a bad course id → 422 on path.courseId', async () => {
      const asAdmin = await get('/admin/v1/courses/nope/stats');
      expect(expectProblem(asAdmin, 'validation_failed').errors?.[0]?.path).toBe('path.courseId');
    });
  });
});
