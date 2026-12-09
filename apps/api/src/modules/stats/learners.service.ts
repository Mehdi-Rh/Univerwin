import { Inject, Injectable } from '@nestjs/common';
import type {
  zAdminCourseLearner,
  zAdminLearnerDetail,
  zAdminListCourseLearnersQuery,
} from '@univerwin/contracts/zod';
import { sql } from 'kysely';
import type { z } from 'zod';
import { DB } from '../../shared/db/db.provider.js';
import type { Database } from '../../shared/db/db.js';
import { AppError, validationFailed } from '../../shared/errors/app-error.js';
import { afterCursor, decodeCursor, toPage, type Page } from '../../shared/pagination/cursor.js';
import type { AttemptSnapshot } from '../assessment/scoring.js';
import { creditedPercent, fitsSort, roundedMean } from './policies.js';
import {
  assertLiveCourse,
  bestScores,
  enrollmentProgress,
  readyVideos,
  visibleQuizzes,
} from './stats.queries.js';

export type CourseLearner = z.infer<typeof zAdminCourseLearner>;
export type LearnerDetail = z.infer<typeof zAdminLearnerDetail>;
export type LearnersQuery = z.infer<typeof zAdminListCourseLearnersQuery>;

const SORT_COLUMNS = {
  progress: 'e.progressPercent',
  lastActivity: 'e.lastActivityAt',
  name: 'e.name',
} as const;

const MAX_ATTEMPTS = 100;

@Injectable()
export class LearnersService {
  constructor(@Inject(DB) private readonly db: Database) {}

  // FR-STAT-3, A-19: keyset on (sort key, user id), so pages never repeat or skip a learner.
  async list(courseId: string, query: LearnersQuery): Promise<Page<CourseLearner>> {
    await assertLiveCourse(this.db, courseId);
    const cursor = query.cursor === undefined ? null : decodeCursor(query.cursor);
    if (cursor && !fitsSort(query.sort, cursor.key)) {
      throw validationFailed([{ path: 'query.cursor', message: 'Cursor of another sort' }]);
    }
    const sortColumn = SORT_COLUMNS[query.sort];
    const learners = this.learners(courseId).as('e');
    const rows = await this.db
      .selectFrom(learners)
      .selectAll()
      .$call((qb) =>
        cursor ? qb.where(afterCursor(sortColumn, 'e.userId', cursor, query.order)) : qb,
      )
      .orderBy(sql.ref(sortColumn), query.order)
      .orderBy('e.userId', query.order)
      .limit(query.limit + 1)
      .execute();
    const page = toPage(rows, query.limit, (row) => ({
      key: { progress: row.progressPercent, lastActivity: row.lastActivityKey, name: row.name }[
        query.sort
      ],
      id: row.userId,
    }));

    const ids = page.items.map((row) => row.id);
    const [scores, quizzesTotal] = await Promise.all([
      ids.length === 0
        ? []
        : bestScores(this.db).where('quizAttempts.enrollmentId', 'in', ids).execute(),
      this.quizCount(courseId),
    ]);
    return {
      items: page.items.map((row) => {
        const mine = scores.filter((s) => s.enrollmentId === row.id);
        return {
          userId: row.userId,
          name: row.name,
          email: row.email,
          progressPercent: row.progressPercent,
          lastActivityAt: row.lastActivityAt.toISOString(),
          quizzesPassed: mine.filter((s) => s.passed).length,
          quizzesTotal,
          avgBestScore: roundedMean(
            mine.length === 0 ? null : mine.reduce((sum, s) => sum + s.bestScore, 0) / mine.length,
          ),
          bestScores: mine.map((s) => ({
            quizId: s.quizId,
            bestScore: s.bestScore,
            passed: s.passed,
          })),
        };
      }),
      nextCursor: page.nextCursor,
    };
  }

  // FR-STAT-4: videos with their real credit, the latest attempts as the learner saw them (snapshots).
  async detail(courseId: string, userId: string): Promise<LearnerDetail> {
    await assertLiveCourse(this.db, courseId);
    const learner = await this.learners(courseId)
      .leftJoin('certificates', 'certificates.enrollmentId', 'enrollments.id')
      .select(['enrollments.createdAt', 'certificates.code'])
      .where('enrollments.userId', '=', userId)
      .executeTakeFirst();
    if (!learner) throw new AppError('learner_not_found', 404);

    const [videos, attempts] = await Promise.all([
      readyVideos(this.db)
        .leftJoin('videoProgress', (join) =>
          join
            .onRef('videoProgress.videoId', '=', 'videos.id')
            .on('videoProgress.enrollmentId', '=', learner.id),
        )
        .select([
          'videos.id',
          'videos.chapterId',
          'videos.title',
          'videos.durationSeconds',
          'videoProgress.creditedSeconds',
          'videoProgress.completedAt',
        ])
        .where('courses.id', '=', courseId)
        .orderBy('chapters.position')
        .orderBy('videos.position')
        .execute(),
      this.db
        .selectFrom('quizAttempts')
        .select([
          'id',
          'quizId',
          'score',
          'passed',
          'startedAt',
          'submittedAt',
          sql<AttemptSnapshot>`${sql.ref('snapshot')}`.as('snapshot'),
        ])
        .where('enrollmentId', '=', learner.id)
        .orderBy('submittedAt', 'desc')
        .orderBy('id', 'desc')
        .limit(MAX_ATTEMPTS)
        .execute(),
    ]);

    return {
      userId,
      name: learner.name,
      email: learner.email,
      enrolledAt: learner.createdAt.toISOString(),
      progressPercent: learner.progressPercent,
      lastActivityAt: learner.lastActivityAt.toISOString(),
      completed: learner.progressPercent === 100,
      certificateCode: learner.code,
      videos: videos.map((video) => {
        const duration = video.durationSeconds ?? 0;
        const credited = video.creditedSeconds ?? 0;
        return {
          videoId: video.id,
          chapterId: video.chapterId,
          title: video.title,
          durationSeconds: duration,
          creditedSeconds: credited,
          creditedPercent: creditedPercent(credited, duration),
          completed: video.completedAt != null,
        };
      }),
      attempts: attempts.map((attempt) => ({
        attemptId: attempt.id,
        quizId: attempt.quizId,
        quizTitle: attempt.snapshot.quizTitle,
        score: attempt.score,
        passed: attempt.passed,
        startedAt: attempt.startedAt.toISOString(),
        submittedAt: attempt.submittedAt.toISOString(),
        questions: attempt.snapshot.questions.map((question) => ({
          questionId: question.questionId,
          prompt: question.prompt,
          correct: question.correct,
          options: question.options.map((option) => ({
            optionId: option.optionId,
            label: option.label,
            isCorrect: option.isCorrect,
            selected: question.selectedOptionIds.includes(option.optionId),
          })),
        })),
      })),
    };
  }

  // Enrolments of the course with the learner's name and A-19 last activity (kept on the enrolment).
  private learners(courseId: string) {
    return enrollmentProgress(this.db)
      .innerJoin('users', 'users.id', 'enrollments.userId')
      .select([
        'users.name',
        'users.email',
        'enrollments.lastActivityAt',
        sql<string>`${sql.ref('enrollments.lastActivityAt')}::text`.as('lastActivityKey'),
      ])
      .where('enrollments.courseId', '=', courseId);
  }

  private async quizCount(courseId: string): Promise<number> {
    const row = await visibleQuizzes(this.db)
      .select((eb) => eb.fn.countAll<number>().as('n'))
      .where('courses.id', '=', courseId)
      .executeTakeFirstOrThrow();
    return row.n;
  }
}
