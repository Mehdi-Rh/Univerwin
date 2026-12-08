import { zProblem } from '@univerwin/contracts/zod';
import type { Response } from 'supertest';
import { expect } from 'vitest';
import type { z } from 'zod';

export type ErrorCode = z.infer<typeof zProblem>['code'];

// R-API-05: an RFC 9457 body that matches the contract's Problem and carries the stable code.
export function expectProblem(res: Response, code: ErrorCode): z.infer<typeof zProblem> {
  expect(res.headers['content-type']).toMatch(/^application\/problem\+json/);
  const problem = zProblem.parse(res.body);
  expect(problem).toMatchObject({ code, status: res.status });
  return problem;
}
