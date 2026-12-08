import { CamelCasePlugin, Kysely, PostgresDialect } from 'kysely';
import pg from 'pg';
import type { DB } from './types.js';

export type Database = Kysely<DB>;

export function createDb(connectionString: string): Database {
  // numeric(10,3) seconds and bigint counters fit a JS number; types.ts is generated to match.
  const types = new pg.TypeOverrides();
  types.setTypeParser(pg.types.builtins.NUMERIC, Number);
  types.setTypeParser(pg.types.builtins.INT8, Number);
  return new Kysely<DB>({
    dialect: new PostgresDialect({ pool: new pg.Pool({ connectionString, types }) }),
    plugins: [new CamelCasePlugin()],
  });
}
