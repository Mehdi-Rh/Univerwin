import { Redis } from 'ioredis';
import request, { type Response } from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { inject } from 'vitest';
import { createTestApp, loginAs, type TestApp } from '../../../test/app.js';
import { expectContract } from '../../../test/contract.js';
import { factories, TEST_PASSWORD, type User } from '../../../test/factories.js';
import { expectProblem } from '../../../test/problem.js';

function sessionIdFrom(res: Response): string {
  const cookie = (res.headers['set-cookie'] as unknown as string[] | undefined)?.[0] ?? '';
  return /^sid=([\w-]+);/.exec(cookie)?.[1] ?? '';
}

describe('auth', () => {
  let t: TestApp;
  let valkey: Redis;
  let user: User;

  beforeAll(async () => {
    t = await createTestApp();
    valkey = new Redis(inject('valkeyUrl'));
    user = await factories(t.db).user({ name: 'Ada Learner' });
  });

  afterAll(async () => {
    valkey.disconnect();
    await t.close();
  });

  const login = (email: string, password = TEST_PASSWORD) =>
    request(t.server).post('/v1/auth/login').send({ email, password });

  describe('session @critical', () => {
    it('login sets an httpOnly SameSite=Lax cookie and a Valkey session with a 7-day TTL', async () => {
      const res = await login(user.email);
      expect(expectContract(res, 'authLogin')).toEqual({
        id: user.id,
        name: 'Ada Learner',
        email: user.email,
        role: 'learner',
      });
      const cookie = (res.headers['set-cookie'] as unknown as string[])[0];
      expect(cookie).toMatch(/^sid=[\w-]{43}; Path=\/; Max-Age=604800; HttpOnly; SameSite=Lax$/);
      const ttl = await valkey.ttl(`session:${sessionIdFrom(res)}`);
      expect(ttl).toBeGreaterThan(604_790);
      expect(ttl).toBeLessThanOrEqual(604_800);
    });

    it('me returns id, name, email and role only; logout kills the session', async () => {
      const agent = request.agent(t.server);
      const sessionId = sessionIdFrom(
        await agent.post('/v1/auth/login').send({ email: user.email, password: TEST_PASSWORD }),
      );
      const me = await agent.get('/v1/me');
      expect(Object.keys(expectContract(me, 'authGetMe')).sort()).toEqual([
        'email',
        'id',
        'name',
        'role',
      ]);
      expect(Object.keys(me.body as object).sort()).toEqual(['email', 'id', 'name', 'role']);

      const out = await agent.post('/v1/auth/logout');
      expect(out.status).toBe(204);
      expect((out.headers['set-cookie'] as unknown as string[])[0]).toMatch(
        /^sid=; Path=\/; Max-Age=0;/,
      );
      expect(await valkey.exists(`session:${sessionId}`)).toBe(0);

      // The old id, even if replayed by hand, no longer works.
      const replay = await request(t.server).get('/v1/me').set('Cookie', `sid=${sessionId}`);
      expect(replay.status).toBe(401);
      expectProblem(replay, 'unauthenticated');
    });
  });

  it('each request slides the session TTL back to 7 days', async () => {
    const { agent } = await loginAs(t, 'admin');
    const res = await agent.get('/v1/me');
    const key = `session:${sessionIdFrom(res)}`;
    await valkey.expire(key, 60);
    await agent.get('/v1/me');
    expect(await valkey.ttl(key)).toBeGreaterThan(604_790);
  });

  it('logs in whatever the email case', async () => {
    expect((await login(user.email.toUpperCase())).status).toBe(200);
  });

  it('login without email → 422 validation_failed', async () => {
    const res = await request(t.server).post('/v1/auth/login').send({ password: TEST_PASSWORD });
    expect(res.status).toBe(422);
    const problem = expectProblem(res, 'validation_failed');
    expect(problem.errors?.map((e) => e.path)).toEqual(['body.email']);
  });

  it('wrong password → 401 invalid_credentials, same body as an unknown email', async () => {
    const someone = await factories(t.db).user();
    const wrong = await login(someone.email, 'not the password');
    const unknown = await login('nobody@test.local', 'not the password');
    expect(wrong.status).toBe(401);
    expectProblem(wrong, 'invalid_credentials');
    expect(unknown.status).toBe(401);
    expect(unknown.body).toEqual(wrong.body);
    expect(wrong.headers['set-cookie']).toBeUndefined();
  });

  it('the 6th fast attempt is refused with 429, even with the right password', async () => {
    const someone = await factories(t.db).user();
    for (let i = 0; i < 5; i++) {
      expect((await login(someone.email, 'not the password')).status).toBe(401);
    }
    const sixth = await login(someone.email);
    expect(sixth.status).toBe(429);
    expectProblem(sixth, 'too_many_login_attempts');
  });

  it('a successful login resets the failure count', async () => {
    const someone = await factories(t.db).user();
    for (let i = 0; i < 4; i++) await login(someone.email, 'not the password');
    expect((await login(someone.email)).status).toBe(200);
    for (let i = 0; i < 4; i++) await login(someone.email, 'not the password');
    expect((await login(someone.email)).status).toBe(200);
  });

  it('a tampered cookie is anonymous', async () => {
    const res = await request(t.server)
      .get('/v1/me')
      .set('Cookie', `sid=${'x'.repeat(43)}`);
    expect(res.status).toBe(401);
    expectProblem(res, 'unauthenticated');
  });
});
