// R-DB-02: types.ts is generated from a throwaway Postgres migrated with the real migrations.
import { execFileSync } from 'node:child_process';
import { PostgreSqlContainer } from '@testcontainers/postgresql';

const container = await new PostgreSqlContainer('postgres:17-alpine').start();
try {
  const url = `${container.getConnectionUri()}?sslmode=disable`;
  const run = (command, args) => execFileSync(command, args, { stdio: 'inherit' });
  run('dbmate', [
    '--url',
    url,
    '--migrations-dir',
    '../../db/migrations',
    '--no-dump-schema',
    'up',
  ]);
  run('kysely-codegen', [
    '--dialect=postgres',
    `--url=${url}`,
    '--camel-case',
    '--numeric-parser=number',
    '--type-mapping={"int8":"number"}',
    '--exclude-pattern=schema_migrations',
    '--out-file=src/shared/db/types.ts',
  ]);
} finally {
  await container.stop();
}
