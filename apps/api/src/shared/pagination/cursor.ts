import { sql, type RawBuilder } from 'kysely';
import { z } from 'zod';
import { validationFailed } from '../errors/app-error.js';

// Keyset position: the sort value of the last row, then its id to break ties.
export interface Cursor {
  key: string | number;
  id: string;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

const cursorSchema = z.tuple([z.union([z.string(), z.number()]), z.uuid()]);

export function encodeCursor(cursor: Cursor): string {
  return Buffer.from(JSON.stringify([cursor.key, cursor.id])).toString('base64url');
}

export function decodeCursor(raw: string): Cursor {
  try {
    const [key, id] = cursorSchema.parse(JSON.parse(Buffer.from(raw, 'base64url').toString()));
    return { key, id };
  } catch {
    throw validationFailed([{ path: 'query.cursor', message: 'Invalid cursor' }]);
  }
}

// Rows strictly after the cursor when sorted by (sortColumn, idColumn). A timestamp sort key
// must be selected as text (`col::text`): a JS Date drops the microseconds and breaks the keyset.
export function afterCursor(
  sortColumn: string,
  idColumn: string,
  cursor: Cursor,
  order: 'asc' | 'desc',
): RawBuilder<boolean> {
  const operator = order === 'asc' ? sql`>` : sql`<`;
  return sql<boolean>`(${sql.ref(sortColumn)}, ${sql.ref(idColumn)}) ${operator} (${cursor.key}, ${cursor.id})`;
}

// Expects `limit + 1` rows: the extra row only says whether another page exists.
export function toPage<T>(rows: T[], limit: number, cursorOf: (row: T) => Cursor): Page<T> {
  const items = rows.slice(0, limit);
  const last = items.at(-1);
  return {
    items,
    nextCursor: rows.length > limit && last ? encodeCursor(cursorOf(last)) : null,
  };
}
