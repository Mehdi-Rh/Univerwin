import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Clock } from '../src/shared/clock.js';
import { createTestApp, type TestApp } from './app.js';

describe('test app', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  it('lets a test move the injected clock forward without sleeping', () => {
    const clock = t.app.get(Clock);
    const before = clock.now().getTime();
    const realStart = Date.now();
    t.clock.advance(15_000);
    expect(clock.now().getTime() - before).toBe(15_000);
    expect(Date.now() - realStart).toBeLessThan(1_000);
  });
});
