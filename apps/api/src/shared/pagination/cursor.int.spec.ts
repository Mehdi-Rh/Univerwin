import { Controller, Get, Inject, Query } from '@nestjs/common';
import { zLearnerListCatalogueQuery } from '@univerwin/contracts/zod';
import { sql } from 'kysely';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { createTestApp, type TestApp } from '../../../test/app.js';
import { Public } from '../../modules/auth/access.decorators.js';
import { factories } from '../../../test/factories.js';
import { expectProblem } from '../../../test/problem.js';
import type { Database } from '../db/db.js';
import { DB } from '../db/db.provider.js';
import { newId } from '../db/uuid.js';
import { ZodPipe } from '../validation/zod.pipe.js';
import { afterCursor, decodeCursor, toPage } from './cursor.js';

const title = `paging-${newId()}`;

@Controller('test/courses')
class PagedController {
  constructor(@Inject(DB) private readonly db: Database) {}

  @Public()
  @Get()
  async list(
    @Query(new ZodPipe(zLearnerListCatalogueQuery))
    query: z.output<typeof zLearnerListCatalogueQuery>,
  ) {
    const cursor = query.cursor ? decodeCursor(query.cursor) : undefined;
    let rows = this.db
      .selectFrom('courses')
      .select(['id', sql<string>`${sql.ref('createdAt')}::text`.as('sortKey')])
      .where('title', '=', title);
    if (cursor) rows = rows.where(afterCursor('createdAt', 'id', cursor, 'desc'));
    const found = await rows
      .orderBy('createdAt', 'desc')
      .orderBy('id', 'desc')
      .limit(query.limit + 1)
      .execute();
    return toPage(found, query.limit, (row) => ({ key: row.sortKey, id: row.id }));
  }
}

describe('cursor pagination', () => {
  let t: TestApp;
  let expected: string[];

  beforeAll(async () => {
    t = await createTestApp({ controllers: [PagedController] });
    const f = factories(t.db);
    const tie = new Date('2026-12-01T10:00:00.123Z');
    const courses = [
      await f.course({ title }),
      await f.course({ title, createdAt: tie }),
      await f.course({ title, createdAt: tie }),
      await f.course({ title, createdAt: tie }),
      await f.course({ title }),
    ];
    const rows = await t.db
      .selectFrom('courses')
      .select('id')
      .where(
        'id',
        'in',
        courses.map((c) => c.id),
      )
      .orderBy('createdAt', 'desc')
      .orderBy('id', 'desc')
      .execute();
    expected = rows.map((r) => r.id);
  });

  afterAll(async () => {
    await t.close();
  });

  const http = () => request(t.server);

  it('walks every row once, in order, across pages (ties broken by id)', async () => {
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const res = await http()
        .get('/test/courses')
        .query({ limit: 2, ...(cursor ? { cursor } : {}) });
      expect(res.status).toBe(200);
      const page = res.body as { items: { id: string }[]; nextCursor: string | null };
      seen.push(...page.items.map((i) => i.id));
      cursor = page.nextCursor;
    } while (cursor);
    expect(seen).toEqual(expected);
  });

  it('defaults the limit to 20', async () => {
    const res = await http().get('/test/courses');
    expect(res.body).toMatchObject({ nextCursor: null });
    expect((res.body as { items: unknown[] }).items).toHaveLength(5);
  });

  it.each(['0', '101', 'ten'])('refuses limit=%s with 422', async (limit) => {
    const res = await http().get('/test/courses').query({ limit });
    expect(res.status).toBe(422);
    expect(expectProblem(res, 'validation_failed').errors?.[0]?.path).toBe('query.limit');
  });

  it('refuses a tampered cursor with 422', async () => {
    const res = await http().get('/test/courses').query({ cursor: 'eyJub3QiOiJ2YWxpZCJ9' });
    expect(res.status).toBe(422);
    expect(expectProblem(res, 'validation_failed').errors?.[0]?.path).toBe('query.cursor');
  });
});
