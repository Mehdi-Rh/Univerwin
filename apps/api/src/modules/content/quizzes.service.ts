import { Inject, Injectable } from '@nestjs/common';
import type { zAdminCreateQuizBody, zAdminUpdateQuizBody } from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { Clock } from '../../shared/clock.js';
import { DB } from '../../shared/db/db.provider.js';
import type { Database } from '../../shared/db/db.js';
import { newId } from '../../shared/db/uuid.js';
import { AppError, validationFailed } from '../../shared/errors/app-error.js';
import { liveChapters, liveQuizzes, liveVideos } from '../../shared/live/live-content.js';
import { courseChapters, lockCourse, type AdminChapter } from './content.queries.js';
import {
  isWithinVideo,
  MAX_QUIZZES_PER_CHAPTER,
  mergePlacement,
  placementIssues,
  type QuizPlacement,
} from './policies.js';

export type AdminQuiz = AdminChapter['quizzes'][number];
type CreateQuiz = z.infer<typeof zAdminCreateQuizBody>;
type UpdateQuiz = z.infer<typeof zAdminUpdateQuizBody>;

const quizNotFound = () => new AppError('quiz_not_found', 404);

@Injectable()
export class QuizzesService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly clock: Clock,
  ) {}

  async create(chapterId: string, body: CreateQuiz): Promise<AdminQuiz> {
    const chapter = await liveChapters(this.db)
      .select('chapters.courseId')
      .where('chapters.id', '=', chapterId)
      .executeTakeFirst();
    if (!chapter) throw new AppError('chapter_not_found', 404);
    const { placement, videoId, atSecond, ...fields } = body;
    const place = { placement, videoId: videoId ?? null, atSecond: atSecond ?? null };
    const id = newId();
    await this.db.transaction().execute(async (trx) => {
      await lockCourse(trx, chapter.courseId);
      await this.checkPlacement(trx, chapterId, place, null);
      const { count } = await liveQuizzes(trx)
        .select((eb) => eb.fn.countAll<number>().as('count'))
        .where('quizzes.chapterId', '=', chapterId)
        .executeTakeFirstOrThrow();
      if (count >= MAX_QUIZZES_PER_CHAPTER) throw new AppError('limit_reached', 409);
      await trx
        .insertInto('quizzes')
        .values({ id, chapterId, ...fields, ...place })
        .execute();
    });
    return this.find(chapter.courseId, id);
  }

  // "Same checks on edit" (06b): any placement field in the body re-runs them on the merged result.
  async update(quizId: string, body: UpdateQuiz): Promise<AdminQuiz> {
    const quiz = await this.findRow(quizId);
    const { placement, videoId, atSecond, ...fields } = body;
    await this.db.transaction().execute(async (trx) => {
      await lockCourse(trx, quiz.courseId);
      const moves = placement !== undefined || videoId !== undefined || atSecond !== undefined;
      const place = moves ? mergePlacement(quiz, { placement, videoId, atSecond }) : null;
      if (place) await this.checkPlacement(trx, quiz.chapterId, place, quizId);
      await trx
        .updateTable('quizzes')
        .set({ ...fields, ...place })
        .where('id', '=', quizId)
        .execute();
    });
    return this.find(quiz.courseId, quizId);
  }

  // FR-ADM-10: hides the quiz; its attempts stay.
  async remove(quizId: string): Promise<void> {
    await this.findRow(quizId);
    await this.db
      .updateTable('quizzes')
      .set({ deletedAt: this.clock.now() })
      .where('id', '=', quizId)
      .execute();
  }

  // Shape first, then the video, then the unique indexes (checked here so they answer 409/422, not 500).
  private async checkPlacement(
    trx: Database,
    chapterId: string,
    place: QuizPlacement,
    quizId: string | null,
  ): Promise<void> {
    const issues = placementIssues(place);
    if (issues.length > 0) throw validationFailed(issues);
    let others = trx.selectFrom('quizzes').select('id').where('deletedAt', 'is', null);
    if (quizId) others = others.where('id', '!=', quizId);
    if (place.videoId === null || place.atSecond === null) {
      const end = await others
        .where('chapterId', '=', chapterId)
        .where('placement', '=', 'chapter_end')
        .executeTakeFirst();
      if (end) throw new AppError('chapter_end_quiz_exists', 409);
      return;
    }
    await this.checkVideoSecond(trx, chapterId, place.videoId, place.atSecond);
    const sameSecond = await others
      .where('videoId', '=', place.videoId)
      .where('atSecond', '=', place.atSecond)
      .executeTakeFirst();
    if (sameSecond) {
      throw validationFailed([
        { path: 'body.atSecond', message: 'Another quiz of this video is at this second.' },
      ]);
    }
  }

  // 06a review #5: only a ready video of the same chapter has the duration to check against.
  private async checkVideoSecond(
    trx: Database,
    chapterId: string,
    videoId: string,
    atSecond: number,
  ): Promise<void> {
    const video = await liveVideos(trx)
      .select(['videos.status', 'videos.durationSeconds'])
      .where('videos.id', '=', videoId)
      .where('videos.chapterId', '=', chapterId)
      .executeTakeFirst();
    if (!video) throw new AppError('video_not_found', 404);
    if (video.status !== 'ready' || video.durationSeconds === null) {
      throw new AppError('video_not_ready', 409);
    }
    if (!isWithinVideo(atSecond, video.durationSeconds)) {
      throw new AppError('at_second_out_of_range', 422, {
        errors: [{ path: 'body.atSecond', message: 'Must be below the video duration.' }],
      });
    }
  }

  private async findRow(quizId: string) {
    const quiz = await liveQuizzes(this.db)
      .select([
        'chapters.courseId',
        'quizzes.chapterId',
        'quizzes.placement',
        'quizzes.videoId',
        'quizzes.atSecond',
      ])
      .where('quizzes.id', '=', quizId)
      .executeTakeFirst();
    if (!quiz) throw quizNotFound();
    return { ...quiz, placement: quiz.placement as QuizPlacement['placement'] };
  }

  private async find(courseId: string, quizId: string): Promise<AdminQuiz> {
    const quizzes = (await courseChapters(this.db, courseId)).flatMap((chapter) => chapter.quizzes);
    const quiz = quizzes.find(({ id }) => id === quizId);
    if (!quiz) throw quizNotFound();
    return quiz;
  }
}
