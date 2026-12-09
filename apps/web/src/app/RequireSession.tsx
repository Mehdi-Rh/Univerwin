import type { AuthMe } from '@univerwin/contracts/types';
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { problemCode } from '../api/problem-messages';
import { ErrorState, Loading, Skeleton } from '../ui/States';
import { wrongAreaRedirect } from './session';
import { useMe } from './use-me';

/** Logged-in areas: waits for /v1/me, keeps each role in its own area (P-12). A 401 is handled globally. */
export function RequireSession({ children }: { children: (me: AuthMe) => ReactNode }) {
  const me = useMe();
  const { pathname } = useLocation();
  if (me.isPending) {
    return (
      <Loading className="flex flex-col gap-6 p-4 md:p-8">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-40 w-full max-w-[1200px]" />
      </Loading>
    );
  }
  if (me.isError) {
    if (problemCode(me.error) === 'unauthenticated') return null;
    return (
      <div className="mx-auto max-w-xl p-4 md:p-8">
        <ErrorState error={me.error} onRetry={() => void me.refetch()} />
      </div>
    );
  }
  const redirect = wrongAreaRedirect(me.data.role, pathname);
  return redirect ? <Navigate to={redirect} replace /> : children(me.data);
}
