import { describe, expect, it } from 'vitest';
import { abilityFor, toRole, type Subject } from './abilities.js';

const subjects: Subject[] = ['Session', 'Learning', 'Content', 'Stats'];

function reachable(role: 'admin' | 'learner'): Subject[] {
  const ability = abilityFor(role);
  return subjects.filter((s) => ability.can('read', s) && ability.can('write', s));
}

describe('abilities', () => {
  it('a learner reaches its session and the learner space only', () => {
    expect(reachable('learner')).toEqual(['Session', 'Learning']);
  });

  it('an admin reaches its session, content and stats, not the learner space', () => {
    expect(reachable('admin')).toEqual(['Session', 'Content', 'Stats']);
  });

  it('knows only the two roles', () => {
    expect(toRole('admin')).toBe('admin');
    expect(toRole('learner')).toBe('learner');
    expect(() => toRole('teacher')).toThrow();
  });
});
