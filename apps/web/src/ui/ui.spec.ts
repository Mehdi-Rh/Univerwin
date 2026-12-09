import { describe, expect, it } from 'vitest';
import { nameInitials } from '../layouts/AccountMenu';
import { initials } from './Card';
import { nextSort } from './DataTable';

describe('nextSort', () => {
  it.each([
    [undefined, 'name', { key: 'name', dir: 'desc' }],
    [{ key: 'name', dir: 'desc' }, 'name', { key: 'name', dir: 'asc' }],
    [{ key: 'name', dir: 'asc' }, 'name', { key: 'name', dir: 'desc' }],
    [{ key: 'name', dir: 'asc' }, 'progress', { key: 'progress', dir: 'desc' }],
  ] as const)('%o then %s → %o', (current, key, expected) => {
    expect(nextSort(current, key)).toEqual(expected);
  });
});

describe('initials', () => {
  it.each([
    ['Python débutant', 'PY'],
    ['  sql ', 'SQ'],
    ['', ''],
  ])('cover of %s → %s', (title, expected) => expect(initials(title)).toBe(expected));

  it.each([
    ['Sara Amrani', 'SA'],
    ['amel  haddad ben', 'AH'],
    ['Karim', 'K'],
  ])('avatar of %s → %s', (name, expected) => expect(nameInitials(name)).toBe(expected));
});
