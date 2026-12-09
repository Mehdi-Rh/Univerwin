import type { Server } from 'node:http';
import type { INestApplication, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent.js';
import { inject } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { Clock } from '../src/shared/clock.js';
import { createDb, type Database } from '../src/shared/db/db.js';
import { DB } from '../src/shared/db/db.provider.js';
import { STORAGE_CONFIG } from '../src/shared/storage/storage.js';
import { createValkey, VALKEY } from '../src/shared/valkey/valkey.provider.js';
import { factories, TEST_PASSWORD, type Role, type User } from './factories.js';

// The time tests set: starts at a fixed instant and only moves when told to.
export class FakeClock extends Clock {
  private current = new Date('2026-12-01T09:00:00.000Z').getTime();

  override now(): Date {
    return new Date(this.current);
  }

  advance(ms: number): void {
    this.current += ms;
  }
}

export interface TestApp {
  app: INestApplication;
  server: Server;
  db: Database;
  clock: FakeClock;
  close: () => Promise<void>;
}

// The real AppModule on the run's Postgres, Valkey and MinIO; `controllers` adds test-only routes.
export async function createTestApp(
  options: { controllers?: Type[]; valkeyUrl?: string } = {},
): Promise<TestApp> {
  const db = createDb(inject('databaseUrl'));
  const clock = new FakeClock();
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
    controllers: options.controllers ?? [],
  })
    .overrideProvider(DB)
    .useValue(db)
    .overrideProvider(VALKEY)
    .useValue(createValkey(options.valkeyUrl ?? inject('valkeyUrl')))
    .overrideProvider(Clock)
    .useValue(clock)
    .overrideProvider(STORAGE_CONFIG)
    .useValue(inject('storage'))
    .compile();
  const app = moduleRef.createNestApplication({ logger: false });
  await app.init();
  // Closing the app destroys the pool (DbShutdown) and the Valkey client (ValkeyShutdown).
  return { app, server: app.getHttpServer() as Server, db, clock, close: () => app.close() };
}

export interface LoggedIn {
  agent: TestAgent;
  user: User;
}

// A new user of that role, logged in through the real login route (task 07); the agent keeps the cookie.
export async function loginAs(t: TestApp, role: Role): Promise<LoggedIn> {
  const user = await factories(t.db).user({ role });
  const agent = request.agent(t.server);
  const res = await agent
    .post('/v1/auth/login')
    .send({ email: user.email, password: TEST_PASSWORD });
  if (res.status !== 200) throw new Error(`loginAs(${role}) got ${res.status} from /v1/auth/login`);
  return { agent, user };
}
