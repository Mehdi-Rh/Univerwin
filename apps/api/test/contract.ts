import * as zod from '@univerwin/contracts/zod';
import type { Response } from 'supertest';
import { expect } from 'vitest';
import type { z } from 'zod';

type Schemas = typeof zod;

// Each contract operation, by its generated SDK name (e.g. `learnerGetCourse`).
export type Op = {
  [K in keyof Schemas]: K extends `z${infer Name}Response` ? Uncapitalize<Name> : never;
}[keyof Schemas];

type ResponseOf<O extends Op> = z.output<Schemas[`z${Capitalize<O>}Response`]>;

export const ops = Object.keys(zod).flatMap((name) => {
  const match = /^z(.+)Response$/.exec(name);
  return match?.[1] ? [match[1].charAt(0).toLowerCase() + match[1].slice(1)] : [];
});

function responseSchema(op: Op): z.ZodType {
  return (zod as unknown as Record<string, z.ZodType>)[
    `z${op.charAt(0).toUpperCase()}${op.slice(1)}Response`
  ] as z.ZodType;
}

// R-TS-04: a 2xx whose body parses with the operation's generated response schema.
export function expectContract<O extends Op>(res: Response, op: O): ResponseOf<O> {
  expect(res.status, JSON.stringify(res.body)).toBeGreaterThanOrEqual(200);
  expect(res.status).toBeLessThan(300);
  const body: unknown = res.status === 204 ? undefined : res.body;
  return responseSchema(op).parse(body) as ResponseOf<O>;
}

// Field names that would leak answers or storage keys to a learner (R-AU-05, R-MD-02).
export function leakedFields(body: unknown): string[] {
  const text = JSON.stringify(body);
  return ['isCorrect', 'storageKey', 'coverKey'].filter((name) => text.includes(`"${name}"`));
}
