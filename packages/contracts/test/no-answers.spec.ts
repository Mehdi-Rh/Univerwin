import { describe, expect, it } from 'vitest';
import { operations, responseSchemas, walk, type Operation } from './openapi.js';

function propertyNames(op: Operation): Set<string> {
  const names = new Set<string>();
  for (const schema of responseSchemas(op)) {
    walk(schema, (s) => Object.keys(s.properties ?? {}).forEach((name) => names.add(name)));
  }
  return names;
}

const learnerFacing = operations.filter((op) => !op.path.startsWith('/admin/'));

describe('correct answers never reach the browser @critical', () => {
  it.each(learnerFacing.map((op) => [op.operationId, op] as const))(
    '%s response schemas have no isCorrect',
    (_, op) => {
      expect(propertyNames(op)).not.toContain('isCorrect');
    },
  );

  it('the scan does find isCorrect in the admin course tree', () => {
    const adminGetCourse = operations.find((op) => op.operationId === 'Admin_getCourse');
    expect(adminGetCourse && propertyNames(adminGetCourse)).toContain('isCorrect');
  });
});
