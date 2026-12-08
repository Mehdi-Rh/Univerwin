import { describe, expect, it } from 'vitest';
import {
  zErrorCode,
  zLearnerReportProgressBody,
  zLearnerSubmitAttemptHeaders,
} from '../generated/ts/zod.gen.js';
import { operations, resolve, responseSchemas, successSchema, walk } from './openapi.js';

const paginated = [
  'Admin_listCourseLearners',
  'Admin_listCourses',
  'Learner_listCatalogue',
  'Learner_listMyCourses',
];

function returnsPage(op: (typeof operations)[number]): boolean {
  const schema = successSchema(op);
  const properties = schema ? resolve(schema).properties : undefined;
  return properties?.items !== undefined;
}

describe('routes and lists @critical', () => {
  it('has exactly the 41 routes of 06b, all under /v1 or /admin/v1', () => {
    expect(operations).toHaveLength(41);
    expect(operations.filter((op) => op.path.startsWith('/admin/v1/'))).toHaveLength(29);
    for (const op of operations) expect(op.path).toMatch(/^\/(admin\/)?v1\//);
    expect(new Set(operations.map((op) => op.operationId)).size).toBe(41);
  });

  it('pages every list as { items, nextCursor } with a limit of 1 to 100', () => {
    expect(
      operations
        .filter(returnsPage)
        .map((op) => op.operationId)
        .sort(),
    ).toEqual(paginated);
    for (const op of operations.filter(returnsPage)) {
      const page = resolve(successSchema(op) ?? {});
      expect(Object.keys(page.properties ?? {})).toEqual(
        expect.arrayContaining(['items', 'nextCursor']),
      );
      const limit = op.parameters.find((p) => p.in === 'query' && p.name === 'limit');
      expect(limit?.schema).toMatchObject({ minimum: 1, maximum: 100 });
      expect(op.parameters.find((p) => p.name === 'cursor')).toBeDefined();
    }
  });

  it('has no offset parameter or field anywhere', () => {
    for (const op of operations) {
      expect(op.parameters.map((p) => p.name.toLowerCase())).not.toContain('offset');
      for (const schema of responseSchemas(op)) {
        walk(schema, (s) => expect(Object.keys(s.properties ?? {})).not.toContain('offset'));
      }
    }
  });
});

describe('contract shape', () => {
  it('bounds every array a route returns (paginated or capped)', () => {
    for (const op of operations) {
      for (const schema of responseSchemas(op)) {
        walk(schema, (s) => {
          if (s.type === 'array') expect(s.maxItems, op.operationId).toBeGreaterThan(0);
        });
      }
    }
  });

  it('answers every error as application/problem+json', () => {
    for (const op of operations) {
      for (const [status, response] of Object.entries(op.responses)) {
        if (Number(status) < 400) continue;
        expect(Object.keys(response.content ?? {}), `${op.operationId} ${status}`).toEqual([
          'application/problem+json',
        ]);
      }
    }
  });

  it('lists known problem codes on every route, and uses every code', () => {
    const used = new Set<string>();
    for (const op of operations) {
      const codes = op['x-problem-codes'] ?? [];
      expect(codes.length, op.operationId).toBeGreaterThan(0);
      for (const code of codes) {
        expect(zErrorCode.options, op.operationId).toContain(code);
        used.add(code);
      }
    }
    expect([...used].sort()).toEqual([...zErrorCode.options].sort());
  });
});

describe('generated zod', () => {
  it('rejects a quiz submit without a UUID Idempotency-Key', () => {
    expect(zLearnerSubmitAttemptHeaders.safeParse({}).success).toBe(false);
    expect(zLearnerSubmitAttemptHeaders.safeParse({ 'Idempotency-Key': 'twice' }).success).toBe(
      false,
    );
    expect(
      zLearnerSubmitAttemptHeaders.safeParse({
        'Idempotency-Key': '0193b3c4-5d6e-7f80-9a1b-2c3d4e5f6a7b',
      }).success,
    ).toBe(true);
  });

  it('rejects a progress report with a negative position', () => {
    expect(zLearnerReportProgressBody.safeParse({ position: -1, clientSeq: 1 }).success).toBe(
      false,
    );
    expect(
      zLearnerReportProgressBody.safeParse({ position: 12.5, clientSeq: 1765200000000 }).success,
    ).toBe(true);
  });
});
