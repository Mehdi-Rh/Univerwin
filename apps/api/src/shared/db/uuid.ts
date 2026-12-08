import { uuidv7 } from 'uuidv7';

// Postgres 17 has no UUIDv7, so ids are made in the app (R-DB-03).
export function newId(): string {
  return uuidv7();
}
