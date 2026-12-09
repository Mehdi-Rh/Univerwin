import { Inject, Injectable } from '@nestjs/common';
import type {
  zAdminCourse,
  zAdminCreateCourseBody,
  zAdminUpdateCourseBody,
} from '@univerwin/contracts/zod';
import type { Selectable } from 'kysely';
import type { z } from 'zod';
import { Clock } from '../../shared/clock.js';
import { DB } from '../../shared/db/db.provider.js';
import type { Database } from '../../shared/db/db.js';
import type { Courses } from '../../shared/db/types.js';
import { newId } from '../../shared/db/uuid.js';
import { AppError, validationFailed } from '../../shared/errors/app-error.js';
import {
  liveChapters,
  liveCourses,
  liveOptions,
  liveQuestions,
  liveQuizzes,
  liveVideos,
} from '../../shared/live/live-content.js';
import { Storage } from '../../shared/storage/storage.js';
import {
  canArchive,
  canPublish,
  isCoverKeyOf,
  publishBlockers,
  type CourseStatus,
} from './policies.js';

export type AdminCourse = z.infer<typeof zAdminCourse>;
export type CreateCourseInput = z.infer<typeof zAdminCreateCourseBody>;
export type UpdateCourseInput = z.infer<typeof zAdminUpdateCourseBody>;

type AdminChapter = AdminCourse['chapters'][number];
type AdminQuiz = AdminChapter['quizzes'][number];
type AdminVideo = AdminChapter['videos'][number];
type CourseRow = Selectable<Courses>;

const courseNotFound = () => new AppError('course_not_found', 404);

@Injectable()
export class CoursesService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly clock: Clock,
    private readonly storage: Storage,
  ) {}

  async create(input: CreateCourseInput): Promise<AdminCourse> {
    const course = await this.db
      .insertInto('courses')
      .values({ id: newId(), title: input.title, description: input.description })
      .returningAll()
      .executeTakeFirstOrThrow();
    return this.toAdminCourse(course);
  }

  async get(courseId: string): Promise<AdminCourse> {
    return this.toAdminCourse(await this.findCourse(this.db, courseId));
  }

  async update(courseId: string, input: UpdateCourseInput): Promise<AdminCourse> {
    await this.findCourse(this.db, courseId);
    if (input.coverKey !== undefined) await this.checkCoverKey(courseId, input.coverKey);
    if (Object.keys(input).length === 0) return this.get(courseId);
    const course = await this.db
      .updateTable('courses')
      .set(input)
      .where('id', '=', courseId)
      .returningAll()
      .executeTakeFirstOrThrow();
    return this.toAdminCourse(course);
  }

  // FR-ADM-10, A-13: hides the course and everything under it; progress and attempts stay.
  async remove(courseId: string): Promise<void> {
    const deleted = await this.db
      .updateTable('courses')
      .set({ deletedAt: this.clock.now() })
      .where('id', '=', courseId)
      .where('deletedAt', 'is', null)
      .executeTakeFirst();
    if (deleted.numUpdatedRows === 0n) throw courseNotFound();
  }

  // NFR-CONS-1: the gate and the status change share one transaction with the course row locked.
  async publish(courseId: string): Promise<AdminCourse> {
    const course = await this.db.transaction().execute(async (trx) => {
      const current = await this.findCourse(trx, courseId, { lock: true });
      if (!canPublish(current.status as CourseStatus)) return current;
      const blockers = publishBlockers(await this.chapterContents(trx, courseId));
      if (blockers.length > 0) throw new AppError('course_not_publishable', 409, { blockers });
      return trx
        .updateTable('courses')
        .set({ status: 'published', publishedAt: this.clock.now() })
        .where('id', '=', courseId)
        .returningAll()
        .executeTakeFirstOrThrow();
    });
    return this.toAdminCourse(course);
  }

  async archive(courseId: string): Promise<AdminCourse> {
    const course = await this.db.transaction().execute(async (trx) => {
      const current = await this.findCourse(trx, courseId, { lock: true });
      if (!canArchive(current.status as CourseStatus)) {
        throw new AppError('course_not_published', 409);
      }
      return trx
        .updateTable('courses')
        .set({ status: 'archived' })
        .where('id', '=', courseId)
        .returningAll()
        .executeTakeFirstOrThrow();
    });
    return this.toAdminCourse(course);
  }

  private async findCourse(
    db: Database,
    courseId: string,
    { lock = false } = {},
  ): Promise<CourseRow> {
    const query = liveCourses(db).selectAll().where('id', '=', courseId);
    const course = await (lock ? query.forUpdate() : query).executeTakeFirst();
    if (!course) throw courseNotFound();
    return course;
  }

  private async checkCoverKey(courseId: string, key: string): Promise<void> {
    if (!isCoverKeyOf(courseId, key)) {
      throw validationFailed([
        { path: 'body.coverKey', message: 'Not a cover key of this course' },
      ]);
    }
    if (!(await this.storage.exists(key))) throw new AppError('upload_missing', 409);
  }

  private async chapterContents(db: Database, courseId: string) {
    const [chapters, videos, quizzes] = await Promise.all([
      liveChapters(db)
        .select('chapters.id')
        .where('chapters.courseId', '=', courseId)
        .orderBy('chapters.position')
        .execute(),
      liveVideos(db)
        .select(['videos.id', 'videos.chapterId', 'videos.status'])
        .where('chapters.courseId', '=', courseId)
        .orderBy('videos.position')
        .execute(),
      liveQuizzes(db)
        .select('quizzes.chapterId')
        .where('chapters.courseId', '=', courseId)
        .execute(),
    ]);
    return chapters.map(({ id }) => ({
      id,
      videos: videos.filter((video) => video.chapterId === id),
      quizCount: quizzes.filter((quiz) => quiz.chapterId === id).length,
    }));
  }

  private async toAdminCourse(course: CourseRow): Promise<AdminCourse> {
    return {
      id: course.id,
      title: course.title,
      description: course.description,
      status: course.status as CourseStatus,
      coverKey: course.coverKey,
      coverUrl: course.coverKey ? await this.storage.readUrl(course.coverKey) : null,
      publishedAt: course.publishedAt?.toISOString() ?? null,
      createdAt: course.createdAt.toISOString(),
      updatedAt: course.updatedAt.toISOString(),
      chapters: await this.chapters(course.id),
    };
  }

  // The builder tree in display order; options carry isCorrect (admin model only).
  private async chapters(courseId: string): Promise<AdminChapter[]> {
    const [chapters, videos, quizzes, questions, options] = await Promise.all([
      liveChapters(this.db)
        .select(['chapters.id', 'chapters.title'])
        .where('chapters.courseId', '=', courseId)
        .orderBy('chapters.position')
        .execute(),
      liveVideos(this.db)
        .select([
          'videos.id',
          'videos.chapterId',
          'videos.title',
          'videos.status',
          'videos.durationSeconds',
          'videos.sizeBytes',
          'videos.failureReason',
        ])
        .where('chapters.courseId', '=', courseId)
        .orderBy('videos.position')
        .execute(),
      liveQuizzes(this.db)
        .select([
          'quizzes.id',
          'quizzes.chapterId',
          'quizzes.title',
          'quizzes.placement',
          'quizzes.videoId',
          'quizzes.atSecond',
          'quizzes.passScore',
          'quizzes.required',
        ])
        .where('chapters.courseId', '=', courseId)
        .orderBy('videos.position', (ob) => ob.asc().nullsLast())
        .orderBy('quizzes.atSecond')
        .execute(),
      liveQuestions(this.db)
        .select(['questions.id', 'questions.quizId', 'questions.prompt'])
        .where('chapters.courseId', '=', courseId)
        .orderBy('questions.position')
        .execute(),
      liveOptions(this.db)
        .select(['options.id', 'options.questionId', 'options.label', 'options.isCorrect'])
        .where('chapters.courseId', '=', courseId)
        .orderBy('options.position')
        .execute(),
    ]);
    const optionsOf = (questionId: string) =>
      options
        .filter((option) => option.questionId === questionId)
        .map(({ id, label, isCorrect }) => ({ id, label, isCorrect }));
    const questionsOf = (quizId: string) =>
      questions
        .filter((question) => question.quizId === quizId)
        .map(({ id, prompt }) => ({ id, prompt, options: optionsOf(id) }));
    return chapters.map((chapter) => ({
      ...chapter,
      videos: videos
        .filter((video) => video.chapterId === chapter.id)
        .map((video) => ({ ...video, status: video.status as AdminVideo['status'] })),
      quizzes: quizzes
        .filter((quiz) => quiz.chapterId === chapter.id)
        .map((quiz) => ({
          ...quiz,
          placement: quiz.placement as AdminQuiz['placement'],
          questions: questionsOf(quiz.id),
        })),
    }));
  }
}
