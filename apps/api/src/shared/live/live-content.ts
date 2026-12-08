import type { Kysely } from 'kysely';
import type { DB } from '../db/types.js';

// A-13, R-DB-07: live = neither the item nor any parent is soft-deleted; readers start here.

export function liveCourses(db: Kysely<DB>) {
  return db.selectFrom('courses').where('courses.deletedAt', 'is', null);
}

export function liveChapters(db: Kysely<DB>) {
  return db
    .selectFrom('chapters')
    .innerJoin('courses', 'courses.id', 'chapters.courseId')
    .where('chapters.deletedAt', 'is', null)
    .where('courses.deletedAt', 'is', null);
}

export function liveVideos(db: Kysely<DB>) {
  return db
    .selectFrom('videos')
    .innerJoin('chapters', 'chapters.id', 'videos.chapterId')
    .innerJoin('courses', 'courses.id', 'chapters.courseId')
    .where('videos.deletedAt', 'is', null)
    .where('chapters.deletedAt', 'is', null)
    .where('courses.deletedAt', 'is', null);
}

// An in-video quiz's parent is its chapter, so its video's deleted_at is checked too (06a review #3).
export function liveQuizzes(db: Kysely<DB>) {
  return db
    .selectFrom('quizzes')
    .innerJoin('chapters', 'chapters.id', 'quizzes.chapterId')
    .innerJoin('courses', 'courses.id', 'chapters.courseId')
    .leftJoin('videos', 'videos.id', 'quizzes.videoId')
    .where('quizzes.deletedAt', 'is', null)
    .where('chapters.deletedAt', 'is', null)
    .where('courses.deletedAt', 'is', null)
    .where('videos.deletedAt', 'is', null);
}

export function liveQuestions(db: Kysely<DB>) {
  return db
    .selectFrom('questions')
    .innerJoin('quizzes', 'quizzes.id', 'questions.quizId')
    .innerJoin('chapters', 'chapters.id', 'quizzes.chapterId')
    .innerJoin('courses', 'courses.id', 'chapters.courseId')
    .leftJoin('videos', 'videos.id', 'quizzes.videoId')
    .where('questions.deletedAt', 'is', null)
    .where('quizzes.deletedAt', 'is', null)
    .where('chapters.deletedAt', 'is', null)
    .where('courses.deletedAt', 'is', null)
    .where('videos.deletedAt', 'is', null);
}

export function liveOptions(db: Kysely<DB>) {
  return db
    .selectFrom('options')
    .innerJoin('questions', 'questions.id', 'options.questionId')
    .innerJoin('quizzes', 'quizzes.id', 'questions.quizId')
    .innerJoin('chapters', 'chapters.id', 'quizzes.chapterId')
    .innerJoin('courses', 'courses.id', 'chapters.courseId')
    .leftJoin('videos', 'videos.id', 'quizzes.videoId')
    .where('options.deletedAt', 'is', null)
    .where('questions.deletedAt', 'is', null)
    .where('quizzes.deletedAt', 'is', null)
    .where('chapters.deletedAt', 'is', null)
    .where('courses.deletedAt', 'is', null)
    .where('videos.deletedAt', 'is', null);
}
