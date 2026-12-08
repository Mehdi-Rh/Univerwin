import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../../../test/app.js';
import { factories, type CourseTree } from '../../../test/factories.js';
import type { Database } from '../db/db.js';
import {
  liveChapters,
  liveCourses,
  liveOptions,
  liveQuestions,
  liveQuizzes,
  liveVideos,
} from './live-content.js';

const twoChapters = {
  chapters: [
    { videos: [{ quizzesAt: [30] }], endQuiz: true },
    { videos: [{ quizzesAt: [10] }, {}], endQuiz: true },
  ],
};

async function softDelete(
  db: Database,
  table: 'courses' | 'chapters' | 'videos',
  id: string,
): Promise<void> {
  await db.updateTable(table).set({ deletedAt: new Date() }).where('id', '=', id).execute();
}

describe('live content helpers', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  async function liveIds(tree: CourseTree) {
    const courseId = tree.course.id;
    const ids = (rows: { id: string }[]) => rows.map((r) => r.id).sort();
    return {
      courses: ids(await liveCourses(t.db).select('id').where('id', '=', courseId).execute()),
      chapters: ids(
        await liveChapters(t.db).select('chapters.id').where('courses.id', '=', courseId).execute(),
      ),
      videos: ids(
        await liveVideos(t.db).select('videos.id').where('courses.id', '=', courseId).execute(),
      ),
      quizzes: ids(
        await liveQuizzes(t.db).select('quizzes.id').where('courses.id', '=', courseId).execute(),
      ),
      questions: ids(
        await liveQuestions(t.db)
          .select('questions.id')
          .where('courses.id', '=', courseId)
          .execute(),
      ),
      options: ids(
        await liveOptions(t.db).select('options.id').where('courses.id', '=', courseId).execute(),
      ),
    };
  }

  it('shows every item of an untouched course', async () => {
    const tree = await factories(t.db).courseTree(twoChapters);
    const live = await liveIds(tree);
    expect(live.chapters).toHaveLength(2);
    expect(live.videos).toHaveLength(3);
    expect(live.quizzes).toHaveLength(4);
    expect(live.questions).toHaveLength(4);
    expect(live.options).toHaveLength(8);
  });

  it('hides a video, its quizzes and their questions under a deleted chapter', async () => {
    const tree = await factories(t.db).courseTree(twoChapters);
    const [gone, kept] = tree.chapters;
    if (!gone || !kept) throw new Error('tree has two chapters');
    await softDelete(t.db, 'chapters', gone.id);
    const live = await liveIds(tree);
    expect(live.chapters).toEqual([kept.id]);
    expect(live.videos).toEqual(kept.videos.map((v) => v.id).sort());
    const keptQuizzes = [...kept.videos.flatMap((v) => v.quizzes), kept.endQuiz];
    expect(live.quizzes).toEqual(keptQuizzes.map((q) => q?.id).sort());
    expect(live.questions).toHaveLength(2);
    expect(live.options).toHaveLength(4);
  });

  it('hides the in-video quiz of a deleted video, not the chapter-end quiz', async () => {
    const tree = await factories(t.db).courseTree({
      chapters: [{ videos: [{ quizzesAt: [30] }, {}], endQuiz: true }],
    });
    const chapter = tree.chapters[0];
    const deleted = chapter?.videos[0];
    if (!chapter?.endQuiz || !deleted) throw new Error('tree has a quiz-carrying video');
    await softDelete(t.db, 'videos', deleted.id);
    const live = await liveIds(tree);
    expect(live.videos).not.toContain(deleted.id);
    expect(live.quizzes).toEqual([chapter.endQuiz.id]);
    expect(live.questions).toEqual(chapter.endQuiz.questions.map((q) => q.id));
  });

  it('hides everything under a deleted course', async () => {
    const tree = await factories(t.db).courseTree(twoChapters);
    await softDelete(t.db, 'courses', tree.course.id);
    expect(await liveIds(tree)).toEqual({
      courses: [],
      chapters: [],
      videos: [],
      quizzes: [],
      questions: [],
      options: [],
    });
  });
});
