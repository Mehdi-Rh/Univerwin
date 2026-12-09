import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { inject } from 'vitest';
import { AppError } from '../errors/app-error.js';
import { createValkey } from '../valkey/valkey.provider.js';
import { Idempotency } from './idempotency.js';

describe('Idempotency', () => {
  const valkey = createValkey(inject('valkeyUrl'));
  const idempotency = new Idempotency(valkey);

  afterAll(() => valkey.disconnect());

  const code = (promise: Promise<unknown>) =>
    promise.then(
      () => 'ok',
      (error: unknown) => (error instanceof AppError ? error.code : String(error)),
    );

  it('runs once for the same key and body, and replays the first response @critical', async () => {
    const key = randomUUID();
    let runs = 0;
    const handler = () => Promise.resolve({ run: ++runs });
    const first = await idempotency.run('u1:route', key, { a: 1 }, handler);
    const second = await idempotency.run('u1:route', key, { a: 1 }, handler);
    expect(runs).toBe(1);
    expect(second).toEqual(first);
  });

  it('refuses the same key with another body: 409 idempotency_key_reused @critical', async () => {
    const key = randomUUID();
    await idempotency.run('u1:route', key, { a: 1 }, () => Promise.resolve('done'));
    expect(
      await code(idempotency.run('u1:route', key, { a: 2 }, () => Promise.resolve('again'))),
    ).toBe('idempotency_key_reused');
  });

  it('answers 409 request_in_progress while the first request runs', async () => {
    const key = randomUUID();
    let finish: (value: string) => void = () => undefined;
    const first = idempotency.run(
      'u1:route',
      key,
      {},
      () => new Promise<string>((resolve) => (finish = resolve)),
    );
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(await code(idempotency.run('u1:route', key, {}, () => Promise.resolve('x')))).toBe(
      'request_in_progress',
    );
    finish('first');
    expect(await first).toBe('first');
  });

  it('keeps keys apart per scope (user + route)', async () => {
    const key = randomUUID();
    expect(await idempotency.run('u1:route', key, {}, () => Promise.resolve(1))).toBe(1);
    expect(await idempotency.run('u2:route', key, {}, () => Promise.resolve(2))).toBe(2);
  });

  it('stores nothing when the request fails, so a retry runs again', async () => {
    const key = randomUUID();
    const failed = idempotency.run('u1:route', key, {}, () =>
      Promise.reject(new AppError('answers_mismatch', 422)),
    );
    expect(await code(failed)).toBe('answers_mismatch');
    expect(await idempotency.run('u1:route', key, {}, () => Promise.resolve('retried'))).toBe(
      'retried',
    );
  });

  it('refuses with 503 service_unavailable when Valkey is down, without running', async () => {
    const down = createValkey('redis://127.0.0.1:1');
    let ran = false;
    const result = new Idempotency(down).run('u1:route', randomUUID(), {}, () => {
      ran = true;
      return Promise.resolve('x');
    });
    expect(await code(result)).toBe('service_unavailable');
    expect(ran).toBe(false);
    down.disconnect();
  });
});
