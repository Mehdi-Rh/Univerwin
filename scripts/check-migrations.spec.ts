import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const script = join(import.meta.dirname, 'check-migrations.sh');

function checkMigration(sql: string): number | null {
  const dir = mkdtempSync(join(tmpdir(), 'check-migrations-'));
  writeFileSync(join(dir, '20261208000000_test.sql'), `-- migrate:up\n${sql}\n`);
  return spawnSync('bash', [script, dir]).status;
}

describe('check-migrations', () => {
  it.each([
    ['an ENUM type', "CREATE TYPE status AS ENUM ('draft', 'published');"],
    [
      'a business SQL function',
      'CREATE FUNCTION foo() RETURNS int AS $$ SELECT 1 $$ LANGUAGE sql;',
    ],
    ['a _url column', 'CREATE TABLE courses (id uuid PRIMARY KEY, cover_url text);'],
  ])('flags %s', (_name, sql) => {
    expect(checkMigration(sql)).toBe(1);
  });

  it.each([
    [
      'the set_updated_at() trigger function',
      'CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$ BEGIN RETURN NEW; END $$ LANGUAGE plpgsql;',
    ],
    [
      'text + CHECK and a storage key',
      "CREATE TABLE courses (status text CHECK (status IN ('draft')), cover_key text);",
    ],
  ])('accepts %s', (_name, sql) => {
    expect(checkMigration(sql)).toBe(0);
  });
});
