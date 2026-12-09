import type { QueryClient } from '@tanstack/react-query';
import { authGetMeQueryKey } from '@univerwin/contracts/query';
import type { Role } from '@univerwin/contracts/types';
import { problemCode, problemMessages } from '../api/problem-messages';
import type { ToastInput } from '../ui/toast-store';

export const LOGIN_PATH = '/login';

const isAdminPath = (path: string) => path === '/admin' || path.startsWith('/admin/');

/** P-12: admins land on /admin, learners on /. */
export const homeFor = (role: Role): string => (role === 'admin' ? '/admin' : '/');

/** Only a same-site path is a valid `next` (no `//host` or `/\host` open redirect). */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\'))
    return null;
  return next;
}

/** Where to go after login: back to `next` when it belongs to the role's area, else the role's home. */
export function afterLogin(role: Role, next: string | null | undefined): string {
  const target = safeNext(next);
  if (!target || target.startsWith(LOGIN_PATH)) return homeFor(role);
  return isAdminPath(target) === (role === 'admin') ? target : homeFor(role);
}

/** A page of the other area sends the user to their own home; null = stay. */
export const wrongAreaRedirect = (role: Role, pathname: string): string | null =>
  isAdminPath(pathname) === (role === 'admin') ? null : homeFor(role);

/** `/login?next=<current page>` so the user comes back after logging in again. */
export function loginPath(current: string): string {
  const next = safeNext(current);
  if (!next || next === '/' || next.startsWith(LOGIN_PATH)) return LOGIN_PATH;
  return `${LOGIN_PATH}?next=${encodeURIComponent(next)}`;
}

type SessionDeps = {
  queryClient: () => QueryClient;
  currentPath: () => string;
  navigate: (to: string) => void;
  toast: (input: ToastInput) => void;
};

/** Any `unauthenticated` answer: drop cached data and go to login; the toast only when a session existed. */
export function onUnauthenticated(deps: SessionDeps) {
  return (error: unknown) => {
    const current = deps.currentPath();
    if (problemCode(error) !== 'unauthenticated' || current.startsWith(LOGIN_PATH)) return;
    const queryClient = deps.queryClient();
    const hadSession = queryClient.getQueryData(authGetMeQueryKey()) !== undefined;
    queryClient.clear();
    if (hadSession) {
      const { title, detail, tone } = problemMessages.unauthenticated;
      deps.toast({ tone, title, detail });
    }
    deps.navigate(loginPath(current));
  };
}
