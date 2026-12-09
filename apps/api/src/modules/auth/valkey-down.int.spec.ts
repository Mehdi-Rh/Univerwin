import { GenericContainer, type StartedTestContainer } from 'testcontainers';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, loginAs, type TestApp } from '../../../test/app.js';
import { factories, TEST_PASSWORD } from '../../../test/factories.js';
import { expectProblem } from '../../../test/problem.js';

// Its own Valkey, so stopping it doesn't disturb the other test files.
describe('Valkey down @critical', () => {
  let valkey: StartedTestContainer;
  let t: TestApp;

  beforeAll(async () => {
    valkey = await new GenericContainer('valkey/valkey:8-alpine').withExposedPorts(6379).start();
    t = await createTestApp({
      valkeyUrl: `redis://${valkey.getHost()}:${valkey.getMappedPort(6379)}`,
    });
  });

  afterAll(async () => {
    await t.close();
  });

  it('refuses with 503 instead of letting requests through', async () => {
    const { agent } = await loginAs(t, 'learner');
    const user = await factories(t.db).user();
    expect((await agent.get('/v1/me')).status).toBe(200);

    await valkey.stop();

    const me = await agent.get('/v1/me');
    expect(me.status).toBe(503);
    expectProblem(me, 'service_unavailable');
    const login = await request(t.server)
      .post('/v1/auth/login')
      .send({ email: user.email, password: TEST_PASSWORD });
    expect(login.status).toBe(503);
    expectProblem(login, 'service_unavailable');
  });
});
