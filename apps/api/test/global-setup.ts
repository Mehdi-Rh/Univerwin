import { GenericContainer } from 'testcontainers';
import type { TestProject } from 'vitest/node';
import { startTestDb } from './db.js';

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
    valkeyUrl: string;
  }
}

// One Postgres and one Valkey per test run (R-TS-03); every test file creates its own data.
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const [postgres, valkey] = await Promise.all([
    startTestDb(),
    new GenericContainer('valkey/valkey:8-alpine').withExposedPorts(6379).start(),
  ]);
  project.provide('databaseUrl', postgres.url);
  project.provide('valkeyUrl', `redis://${valkey.getHost()}:${valkey.getMappedPort(6379)}`);
  return async () => {
    await Promise.all([postgres.stop(), valkey.stop()]);
  };
}
