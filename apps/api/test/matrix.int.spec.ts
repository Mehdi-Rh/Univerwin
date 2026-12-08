import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, loginAs, type TestApp } from './app.js';
import { expectContract, ops } from './contract.js';
import { factories } from './factories.js';
import { expectedFor, matrix, type Caller } from './matrix.js';
import { expectProblem } from './problem.js';

const callers: Caller[] = ['anonymous', 'learner', 'admin'];

describe('permission matrix @critical', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  it('names contract operations, each once', () => {
    expect(ops).toHaveLength(41);
    const named = matrix.map((row) => row.op);
    expect(named.filter((op) => !ops.includes(op))).toEqual([]);
    expect(new Set(named).size).toBe(named.length);
  });

  for (const row of matrix) {
    for (const caller of callers) {
      const expected = expectedFor(row.access, caller);
      const outcome = expected === 'ok' ? '2xx' : String(expected.status);
      it(`${row.op} · ${caller} → ${outcome}`, async () => {
        const session =
          caller === 'anonymous'
            ? { agent: request.agent(t.server), user: null }
            : await loginAs(t, caller);
        const res = await row.request({ ...session, f: factories(t.db) });
        if (expected === 'ok') expectContract(res, row.op);
        else {
          expect(res.status).toBe(expected.status);
          expectProblem(res, expected.code);
        }
      });
    }
  }
});
