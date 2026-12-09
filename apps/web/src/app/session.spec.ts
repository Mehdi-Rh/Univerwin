import { authGetMeQueryKey } from '@univerwin/contracts/query';
import { describe, expect, it, vi } from 'vitest';
import { createQueryClient } from './query-client';
import { afterLogin, loginPath, onUnauthenticated, safeNext, wrongAreaRedirect } from './session';

describe('safeNext', () => {
  it.each([
    ['/courses/1?x=2', '/courses/1?x=2'],
    ['//evil.test', null],
    ['/\\evil.test', null],
    ['https://evil.test', null],
    ['', null],
    [null, null],
  ])('%s → %s', (next, expected) => expect(safeNext(next)).toBe(expected));
});

describe('afterLogin (P-12)', () => {
  it.each([
    ['admin', null, '/admin'],
    ['learner', null, '/'],
    ['learner', '/courses/1', '/courses/1'],
    ['admin', '/admin/courses/1', '/admin/courses/1'],
    ['learner', '/admin/courses/1', '/'],
    ['admin', '/courses/1', '/admin'],
    ['learner', '/login?next=/x', '/'],
    ['admin', '//evil.test', '/admin'],
  ] as const)('%s with next %s → %s', (role, next, expected) => {
    expect(afterLogin(role, next)).toBe(expected);
  });
});

describe('wrongAreaRedirect', () => {
  it.each([
    ['learner', '/', null],
    ['learner', '/administration', null],
    ['learner', '/admin', '/'],
    ['learner', '/admin/courses/1', '/'],
    ['admin', '/admin/courses/1', null],
    ['admin', '/catalogue', '/admin'],
  ] as const)('%s on %s → %s', (role, path, expected) => {
    expect(wrongAreaRedirect(role, path)).toBe(expected);
  });
});

describe('loginPath', () => {
  it.each([
    ['/courses/1?tab=2', '/login?next=%2Fcourses%2F1%3Ftab%3D2'],
    ['/', '/login'],
    ['/login?next=%2Fx', '/login'],
  ])('%s → %s', (current, expected) => expect(loginPath(current)).toBe(expected));
});

const me = { id: 'u1', name: 'Sara Amrani', email: 'sara@example.test', role: 'learner' };

function setup({ path = '/courses/1', loggedIn = true } = {}) {
  const navigate = vi.fn<(to: string) => void>();
  const toast = vi.fn();
  const queryClient = createQueryClient(
    onUnauthenticated({
      queryClient: () => queryClient,
      currentPath: () => path,
      navigate,
      toast,
    }),
  );
  if (loggedIn) queryClient.setQueryData(authGetMeQueryKey(), me);
  // The generated client rejects with the problem body, not an Error.
  /* eslint-disable @typescript-eslint/prefer-promise-reject-errors */
  const failQuery = (error: unknown) =>
    queryClient
      .fetchQuery({ queryKey: ['any'], queryFn: () => Promise.reject(error), retry: false })
      .catch(() => undefined);
  const failMutation = (error: unknown) =>
    queryClient
      .getMutationCache()
      .build(queryClient, { mutationFn: () => Promise.reject(error) })
      .execute(undefined)
      .catch(() => undefined);
  /* eslint-enable @typescript-eslint/prefer-promise-reject-errors */
  return { navigate, toast, queryClient, failQuery, failMutation };
}

const unauthenticated = { type: 'about:blank', status: 401, code: 'unauthenticated' };

describe('session expired (deep review #8)', () => {
  it.each(['failQuery', 'failMutation'] as const)(
    'a 401 from %s redirects to login with next and shows the toast',
    async (kind) => {
      const s = setup();
      await s[kind](unauthenticated);
      expect(s.navigate).toHaveBeenCalledWith('/login?next=%2Fcourses%2F1');
      expect(s.toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Session expirée', tone: 'neutral' }),
      );
      expect(s.queryClient.getQueryData(authGetMeQueryKey())).toBeUndefined();
    },
  );

  it('redirects without the toast when there was no session (first visit)', async () => {
    const s = setup({ loggedIn: false });
    await s.failQuery(unauthenticated);
    expect(s.navigate).toHaveBeenCalledWith('/login?next=%2Fcourses%2F1');
    expect(s.toast).not.toHaveBeenCalled();
  });

  it.each([
    ['a wrong password on the login form', { status: 401, code: 'invalid_credentials' }],
    ['a 403', { status: 403, code: 'forbidden' }],
    ['a network error', new TypeError('Failed to fetch')],
  ])('ignores %s', async (_, error) => {
    const s = setup();
    await s.failQuery(error);
    expect(s.navigate).not.toHaveBeenCalled();
    expect(s.toast).not.toHaveBeenCalled();
  });

  it('stays put when already on the login page', async () => {
    const s = setup({ path: '/login' });
    await s.failQuery(unauthenticated);
    expect(s.navigate).not.toHaveBeenCalled();
  });
});
