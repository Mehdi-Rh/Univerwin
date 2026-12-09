import { randomUUID } from 'node:crypto';
import type { Response } from 'supertest';
import type TestAgent from 'supertest/lib/agent.js';
import type { Op } from './contract.js';
import { TEST_PASSWORD, type Factories, type User } from './factories.js';

// 06b access legend: 🌐 public · 👤 any logged-in user · 🎓 learner · 🛠 admin.
export type Access = 'public' | 'user' | 'learner' | 'admin';
export type Caller = 'anonymous' | 'learner' | 'admin';

export interface RowContext {
  agent: TestAgent;
  f: Factories;
  // null for the anonymous caller.
  user: User | null;
}

export interface MatrixRow {
  op: Op;
  access: Access;
  // Builds a valid request with its own fresh data, so the 2xx case also proves the happy path.
  request: (ctx: RowContext) => PromiseLike<Response>;
}

export type Expected =
  'ok' | { status: 401; code: 'unauthenticated' } | { status: 403; code: 'forbidden' };

const unauthenticated = { status: 401, code: 'unauthenticated' } as const;
const forbidden = { status: 403, code: 'forbidden' } as const;

export function expectedFor(access: Access, caller: Caller): Expected {
  if (access === 'public') return 'ok';
  if (caller === 'anonymous') return unauthenticated;
  if (access === 'user' || access === caller) return 'ok';
  return forbidden;
}

// One row per OpenAPI operation (R-TS-01); each route task adds its rows.
export const matrix: MatrixRow[] = [
  {
    op: 'authLogin',
    access: 'public',
    request: async ({ agent, f }) => {
      const user = await f.user();
      return agent.post('/v1/auth/login').send({ email: user.email, password: TEST_PASSWORD });
    },
  },
  { op: 'authLogout', access: 'user', request: ({ agent }) => agent.post('/v1/auth/logout') },
  { op: 'authGetMe', access: 'user', request: ({ agent }) => agent.get('/v1/me') },
  {
    op: 'adminListCourses',
    access: 'admin',
    request: async ({ agent, f }) => {
      const { course } = await f.courseTree();
      await f.enrollment((await f.user()).id, course.id);
      return agent.get('/admin/v1/courses').query({ limit: 5 });
    },
  },
  {
    op: 'adminGetCourseStats',
    access: 'admin',
    request: async ({ agent, f }) => {
      const { course, chapters } = await f.courseTree();
      const enrollment = await f.enrollment((await f.user()).id, course.id);
      const video = chapters[0]?.videos[0];
      if (video) await f.progress(enrollment.id, video.id, { creditedSeconds: 30 });
      if (chapters[0]?.endQuiz) await f.attempt(enrollment.id, chapters[0].endQuiz);
      return agent.get(`/admin/v1/courses/${course.id}/stats`);
    },
  },
  {
    op: 'adminListCourseLearners',
    access: 'admin',
    request: async ({ agent, f }) => {
      const { course } = await f.courseTree();
      await f.enrollment((await f.user()).id, course.id);
      return agent.get(`/admin/v1/courses/${course.id}/learners`);
    },
  },
  {
    op: 'adminGetCourseLearner',
    access: 'admin',
    request: async ({ agent, f }) => {
      const { course, chapters } = await f.courseTree();
      const learner = await f.user();
      const enrollment = await f.enrollment(learner.id, course.id);
      if (chapters[0]?.endQuiz) await f.attempt(enrollment.id, chapters[0].endQuiz);
      return agent.get(`/admin/v1/courses/${course.id}/learners/${learner.id}`);
    },
  },
  {
    op: 'adminCreateCourse',
    access: 'admin',
    request: ({ agent }) =>
      agent.post('/admin/v1/courses').send({ title: 'New course', description: 'About it.' }),
  },
  {
    op: 'adminGetCourse',
    access: 'admin',
    request: async ({ agent, f }) =>
      agent.get(`/admin/v1/courses/${(await f.courseTree()).course.id}`),
  },
  {
    op: 'adminUpdateCourse',
    access: 'admin',
    request: async ({ agent, f }) =>
      agent.patch(`/admin/v1/courses/${(await f.course()).id}`).send({ title: 'Renamed' }),
  },
  {
    op: 'adminDeleteCourse',
    access: 'admin',
    request: async ({ agent, f }) => agent.delete(`/admin/v1/courses/${(await f.course()).id}`),
  },
  {
    op: 'adminPublishCourse',
    access: 'admin',
    request: async ({ agent, f }) => {
      const { course } = await f.courseTree({ status: 'draft' });
      return agent.post(`/admin/v1/courses/${course.id}/publish`);
    },
  },
  {
    op: 'adminArchiveCourse',
    access: 'admin',
    request: async ({ agent, f }) =>
      agent.post(`/admin/v1/courses/${(await f.course()).id}/archive`),
  },
  {
    op: 'adminCreateChapter',
    access: 'admin',
    request: async ({ agent, f }) =>
      agent.post(`/admin/v1/courses/${(await f.course()).id}/chapters`).send({ title: 'Intro' }),
  },
  {
    op: 'adminReorderChapters',
    access: 'admin',
    request: async ({ agent, f }) => {
      const { course, chapters } = await f.courseTree({ chapters: [{}, {}] });
      return agent
        .put(`/admin/v1/courses/${course.id}/chapter-order`)
        .send({ chapterIds: chapters.map(({ id }) => id).reverse() });
    },
  },
  {
    op: 'adminUpdateChapter',
    access: 'admin',
    request: async ({ agent, f }) => {
      const { chapters } = await f.courseTree();
      return agent.patch(`/admin/v1/chapters/${chapters[0]?.id}`).send({ title: 'Renamed' });
    },
  },
  {
    op: 'adminDeleteChapter',
    access: 'admin',
    request: async ({ agent, f }) =>
      agent.delete(`/admin/v1/chapters/${(await f.chapter((await f.course()).id)).id}`),
  },
  {
    op: 'adminReorderVideos',
    access: 'admin',
    request: async ({ agent, f }) => {
      const { chapters } = await f.courseTree({ chapters: [{ videos: [{}, {}] }] });
      const chapter = chapters[0];
      return agent
        .put(`/admin/v1/chapters/${chapter?.id}/video-order`)
        .send({ videoIds: chapter?.videos.map(({ id }) => id).reverse() });
    },
  },
  {
    op: 'adminUpdateVideo',
    access: 'admin',
    request: async ({ agent, f }) => {
      const video = (await f.courseTree()).chapters[0]?.videos[0];
      return agent.patch(`/admin/v1/videos/${video?.id}`).send({ title: 'Renamed' });
    },
  },
  {
    op: 'adminDeleteVideo',
    access: 'admin',
    request: async ({ agent, f }) => {
      const video = (await f.courseTree()).chapters[0]?.videos[0];
      return agent.delete(`/admin/v1/videos/${video?.id}`);
    },
  },
  {
    op: 'adminCreateVideo',
    access: 'admin',
    request: async ({ agent, f }) => {
      const { chapters } = await f.courseTree();
      return agent
        .post(`/admin/v1/chapters/${chapters[0]?.id}/videos`)
        .send({ title: 'New video' });
    },
  },
  {
    op: 'adminCreateVideoUpload',
    access: 'admin',
    request: async ({ agent, f }) => {
      const chapter = await f.chapter((await f.course()).id);
      const video = await f.video(chapter.id, {
        status: 'failed',
        durationSeconds: null,
        sizeBytes: null,
        failureReason: 'The file has no video stream.',
      });
      return agent.post(`/admin/v1/videos/${video.id}/upload-url`);
    },
  },
  {
    op: 'adminCompleteVideoUpload',
    access: 'admin',
    // A ready video answers as is: the full upload flow is in media.int.spec.ts.
    request: async ({ agent, f }) => {
      const video = (await f.courseTree()).chapters[0]?.videos[0];
      return agent.post(`/admin/v1/videos/${video?.id}/upload-complete`);
    },
  },
  {
    op: 'adminGetVideoPreview',
    access: 'admin',
    request: async ({ agent, f }) => {
      const video = (await f.courseTree()).chapters[0]?.videos[0];
      return agent.get(`/admin/v1/videos/${video?.id}/preview`);
    },
  },
  {
    op: 'adminCreateCoverUpload',
    access: 'admin',
    request: async ({ agent, f }) =>
      agent
        .post(`/admin/v1/courses/${(await f.course()).id}/cover-upload`)
        .send({ contentType: 'image/png' }),
  },
  {
    op: 'adminCreateQuiz',
    access: 'admin',
    request: async ({ agent, f }) => {
      const chapter = (await f.courseTree({ chapters: [{}] })).chapters[0];
      return agent.post(`/admin/v1/chapters/${chapter?.id}/quizzes`).send({
        title: 'Checkpoint',
        placement: 'in_video',
        videoId: chapter?.videos[0]?.id,
        atSecond: 30,
        passScore: 70,
        required: true,
      });
    },
  },
  {
    op: 'adminUpdateQuiz',
    access: 'admin',
    request: async ({ agent, f }) => {
      const quiz = (await f.courseTree()).chapters[0]?.endQuiz;
      return agent.patch(`/admin/v1/quizzes/${quiz?.id}`).send({ passScore: 80 });
    },
  },
  {
    op: 'adminDeleteQuiz',
    access: 'admin',
    request: async ({ agent, f }) => {
      const quiz = (await f.courseTree()).chapters[0]?.endQuiz;
      return agent.delete(`/admin/v1/quizzes/${quiz?.id}`);
    },
  },
  {
    op: 'adminCreateQuestion',
    access: 'admin',
    request: async ({ agent, f }) => {
      const quiz = (await f.courseTree()).chapters[0]?.endQuiz;
      return agent.post(`/admin/v1/quizzes/${quiz?.id}/questions`).send({
        prompt: 'Which one?',
        options: [
          { label: 'This one', isCorrect: true },
          { label: 'That one', isCorrect: false },
        ],
      });
    },
  },
  {
    op: 'adminReorderQuestions',
    access: 'admin',
    request: async ({ agent, f }) => {
      const quiz = await f.quiz((await f.chapter((await f.course()).id)).id, {}, [{}, {}]);
      return agent
        .put(`/admin/v1/quizzes/${quiz.id}/question-order`)
        .send({ questionIds: quiz.questions.map(({ id }) => id).reverse() });
    },
  },
  {
    op: 'adminUpdateQuestion',
    access: 'admin',
    request: async ({ agent, f }) => {
      const question = (await f.courseTree()).chapters[0]?.endQuiz?.questions[0];
      return agent.patch(`/admin/v1/questions/${question?.id}`).send({
        prompt: 'Reworded?',
        options: [
          { label: 'Yes', isCorrect: true },
          { label: 'No', isCorrect: false },
        ],
      });
    },
  },
  {
    op: 'adminDeleteQuestion',
    access: 'admin',
    request: async ({ agent, f }) => {
      const question = (await f.courseTree()).chapters[0]?.endQuiz?.questions[0];
      return agent.delete(`/admin/v1/questions/${question?.id}`);
    },
  },
  {
    op: 'learnerListCatalogue',
    access: 'learner',
    request: ({ agent }) => agent.get('/v1/courses'),
  },
  {
    op: 'learnerGetCourse',
    access: 'learner',
    request: async ({ agent, f }) => agent.get(`/v1/courses/${(await f.courseTree()).course.id}`),
  },
  {
    op: 'learnerEnroll',
    access: 'learner',
    request: async ({ agent, f }) =>
      agent.post(`/v1/courses/${(await f.courseTree()).course.id}/enrollment`),
  },
  {
    op: 'learnerListMyCourses',
    access: 'learner',
    request: async ({ agent, f, user }) => {
      if (user) await f.enrollment(user.id, (await f.courseTree()).course.id);
      return agent.get('/v1/me/courses');
    },
  },
  {
    op: 'learnerGetPlayback',
    access: 'learner',
    request: async ({ agent, f, user }) => {
      const tree = await f.courseTree();
      if (user) await f.enrollment(user.id, tree.course.id);
      return agent.get(`/v1/videos/${tree.chapters[0]?.videos[0]?.id}/playback`);
    },
  },
  {
    op: 'learnerReportProgress',
    access: 'learner',
    request: async ({ agent, f, user }) => {
      const tree = await f.courseTree();
      if (user) await f.enrollment(user.id, tree.course.id);
      return agent
        .post(`/v1/videos/${tree.chapters[0]?.videos[0]?.id}/progress`)
        .send({ position: 0, clientSeq: 1 });
    },
  },
  {
    op: 'learnerGetQuiz',
    access: 'learner',
    request: async ({ agent, f, user }) => {
      const tree = await f.courseTree();
      if (user) await f.enrollment(user.id, tree.course.id);
      return agent.get(`/v1/quizzes/${tree.chapters[0]?.videos[0]?.quizzes[0]?.id}`);
    },
  },
  {
    op: 'learnerSubmitAttempt',
    access: 'learner',
    request: async ({ agent, f, user }) => {
      const tree = await f.courseTree();
      if (user) await f.enrollment(user.id, tree.course.id);
      const quiz = tree.chapters[0]?.videos[0]?.quizzes[0];
      const question = quiz?.questions[0];
      return agent
        .post(`/v1/quizzes/${quiz?.id}/attempts`)
        .set('Idempotency-Key', randomUUID())
        .send({
          startedAt: new Date().toISOString(),
          answers: [{ questionId: question?.id, optionIds: [question?.options[0]?.id] }],
        });
    },
  },
  {
    op: 'publicGetCertificate',
    access: 'public',
    request: async ({ agent, f }) => {
      const learner = await f.user();
      const enrollment = await f.enrollment(learner.id, (await f.course()).id);
      return agent.get(`/v1/certificates/${(await f.certificate(enrollment.id)).code}`);
    },
  },
];
