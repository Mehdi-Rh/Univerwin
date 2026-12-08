import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { resolveBinary } from 'dbmate';
import { createDb, type Database } from '../src/shared/db/db.js';

const migrationsDir = fileURLToPath(new URL('../../../db/migrations', import.meta.url));

export interface TestDb {
  url: string;
  db: Database;
  stop: () => Promise<void>;
}

// R-TS-03: a real Postgres 17, migrated with the same dbmate SQL as production.
export async function startTestDb(): Promise<TestDb> {
  const container = await new PostgreSqlContainer('postgres:17-alpine').start();
  const url = `${container.getConnectionUri()}?sslmode=disable`;
  await promisify(execFile)(resolveBinary(), [
    '--url',
    url,
    '--migrations-dir',
    migrationsDir,
    '--no-dump-schema',
    'up',
  ]);
  const db = createDb(url);
  return {
    url,
    db,
    stop: async () => {
      await db.destroy();
      await container.stop();
    },
  };
}
