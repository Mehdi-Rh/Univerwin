import { sql } from 'kysely';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestDb, type TestDb } from '../../../test/db.js';
import type { Database } from './db.js';
import { newId } from './uuid.js';

const contentTables = ['chapters', 'courses', 'options', 'questions', 'quizzes', 'videos'];

let testDb: TestDb;
let db: Database;

beforeAll(async () => {
  testDb = await startTestDb();
  db = testDb.db;
}, 120_000);

afterAll(async () => {
  await testDb?.stop();
});

describe('schema rules @critical', () => {
  it('gives every foreign key a plain index that starts with its columns (R-DB-06)', async () => {
    const { rows } = await sql<{ name: string }>`
      SELECT c.conname AS name
      FROM pg_constraint c
      WHERE c.contype = 'f'
        AND c.connamespace = 'public'::regnamespace
        AND NOT EXISTS (
          SELECT 1 FROM pg_index i
          WHERE i.indrelid = c.conrelid
            AND i.indpred IS NULL
            AND (i.indkey::int2[])[0:cardinality(c.conkey) - 1]::int2[] = c.conkey
        )`.execute(db);
    expect(rows).toEqual([]);
  });

  it('puts deleted_at on content tables only (R-DB-07)', async () => {
    const { rows } = await sql<{ name: string }>`
      SELECT table_name AS name FROM information_schema.columns
      WHERE table_schema = 'public' AND column_name = 'deleted_at'
      ORDER BY table_name`.execute(db);
    expect(rows.map((row) => row.name)).toEqual(contentTables);
  });

  it('has no enum types (R-DB-04)', async () => {
    const { rows } = await sql<{ name: string }>`
      SELECT typname AS name FROM pg_type WHERE typtype = 'e'`.execute(db);
    expect(rows).toEqual([]);
  });
});

async function insertCourse(): Promise<string> {
  const id = newId();
  await db.insertInto('courses').values({ id, title: 'Course', description: 'About' }).execute();
  return id;
}

async function insertChapter(courseId: string, position = 1): Promise<string> {
  const id = newId();
  await db.insertInto('chapters').values({ id, courseId, title: 'Chapter', position }).execute();
  return id;
}

async function insertReadyVideo(chapterId: string): Promise<string> {
  const id = newId();
  await db
    .insertInto('videos')
    .values({
      id,
      chapterId,
      title: 'Video',
      position: 1,
      status: 'ready',
      storageKey: `videos/${id}.mp4`,
      durationSeconds: 60,
    })
    .execute();
  return id;
}

async function insertEnrollment(): Promise<string> {
  const userId = newId();
  await db
    .insertInto('users')
    .values({
      id: userId,
      email: `${userId}@example.com`,
      name: 'Learner',
      role: 'learner',
      passwordHash: 'hash',
    })
    .execute();
  const id = newId();
  await db
    .insertInto('enrollments')
    .values({ id, userId, courseId: await insertCourse() })
    .execute();
  return id;
}

describe('constraints @critical', () => {
  it('refuses a second enrolment of the same learner in the same course', async () => {
    const enrollmentId = await insertEnrollment();
    const first = await db
      .selectFrom('enrollments')
      .select(['userId', 'courseId'])
      .where('id', '=', enrollmentId)
      .executeTakeFirstOrThrow();

    await expect(
      db
        .insertInto('enrollments')
        .values({ id: newId(), ...first })
        .execute(),
    ).rejects.toMatchObject({ code: '23505', constraint: 'enrollments_user_id_course_id_key' });
  });

  it('refuses a ready video without a duration', async () => {
    const chapterId = await insertChapter(await insertCourse());

    await expect(
      db
        .insertInto('videos')
        .values({
          id: newId(),
          chapterId,
          title: 'Video',
          position: 1,
          status: 'ready',
          storageKey: 'videos/a.mp4',
        })
        .execute(),
    ).rejects.toMatchObject({ code: '23514', constraint: 'videos_check' });
  });

  it("refuses an in-video quiz on another chapter's video", async () => {
    const courseId = await insertCourse();
    const videoId = await insertReadyVideo(await insertChapter(courseId, 1));
    const otherChapterId = await insertChapter(courseId, 2);

    await expect(
      db
        .insertInto('quizzes')
        .values({
          id: newId(),
          chapterId: otherChapterId,
          title: 'Quiz',
          placement: 'in_video',
          videoId,
          atSecond: 10,
          passScore: 70,
          required: true,
        })
        .execute(),
    ).rejects.toMatchObject({ code: '23503', constraint: 'quizzes_video_id_chapter_id_fkey' });
  });

  it('refuses a second live end-of-chapter quiz in a chapter', async () => {
    const chapterId = await insertChapter(await insertCourse());
    const endQuiz = () => ({
      id: newId(),
      chapterId,
      title: 'Final quiz',
      placement: 'chapter_end',
      passScore: 70,
      required: true,
    });
    await db.insertInto('quizzes').values(endQuiz()).execute();

    await expect(db.insertInto('quizzes').values(endQuiz()).execute()).rejects.toMatchObject({
      code: '23505',
      constraint: 'quizzes_chapter_end_key',
    });
  });

  it.each(['ABCDEFGHIJK', 'ABCDEFGHIJKLM', 'abcdefghijkl', 'ABCDEFGHIJK1', 'ABCD-EFGH-IJ'])(
    'refuses certificate code %s',
    async (code) => {
      const enrollmentId = await insertEnrollment();

      await expect(
        db.insertInto('certificates').values({ id: newId(), enrollmentId, code }).execute(),
      ).rejects.toMatchObject({ code: '23514', constraint: 'certificates_code_check' });
    },
  );

  it('accepts a 12-character base32 certificate code', async () => {
    const enrollmentId = await insertEnrollment();

    await db
      .insertInto('certificates')
      .values({ id: newId(), enrollmentId, code: 'ABCDEFGHJK27' })
      .execute();
  });

  it('refuses an attempt submitted before it started', async () => {
    const enrollmentId = await insertEnrollment();
    const chapterId = await insertChapter(await insertCourse());
    const quizId = newId();
    await db
      .insertInto('quizzes')
      .values({
        id: quizId,
        chapterId,
        title: 'Quiz',
        placement: 'chapter_end',
        passScore: 70,
        required: true,
      })
      .execute();

    await expect(
      db
        .insertInto('quizAttempts')
        .values({
          id: newId(),
          enrollmentId,
          quizId,
          score: 80,
          passed: true,
          snapshot: JSON.stringify({}),
          startedAt: new Date('2026-12-08T10:00:00Z'),
          submittedAt: new Date('2026-12-08T09:59:59Z'),
        })
        .execute(),
    ).rejects.toMatchObject({ code: '23514', constraint: 'quiz_attempts_check' });
  });
});

describe('other constraints', () => {
  it('refuses an in-video quiz without a second', async () => {
    const chapterId = await insertChapter(await insertCourse());
    const videoId = await insertReadyVideo(chapterId);

    await expect(
      db
        .insertInto('quizzes')
        .values({
          id: newId(),
          chapterId,
          title: 'Quiz',
          placement: 'in_video',
          videoId,
          passScore: 70,
          required: true,
        })
        .execute(),
    ).rejects.toMatchObject({ code: '23514', constraint: 'quizzes_check' });
  });

  it('frees the position of a deleted chapter', async () => {
    const courseId = await insertCourse();
    const chapterId = await insertChapter(courseId, 1);
    await expect(insertChapter(courseId, 1)).rejects.toMatchObject({ code: '23505' });

    await db
      .updateTable('chapters')
      .set({ deletedAt: new Date() })
      .where('id', '=', chapterId)
      .execute();

    await expect(insertChapter(courseId, 1)).resolves.toEqual(expect.any(String));
  });
});
