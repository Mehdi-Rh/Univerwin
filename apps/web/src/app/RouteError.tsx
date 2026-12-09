import type { ReactNode } from 'react';
import { useRouteError } from 'react-router';
import { ErrorState } from '../ui/States';

const Page = ({ children }: { children: ReactNode }) => (
  <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center p-4">{children}</main>
);

export const NotFound = () => (
  <Page>
    <ErrorState error={{ code: 'route_not_found' }} />
  </Page>
);

/** A render crash or a lazy chunk that failed to load. */
export function RouteError() {
  const error = useRouteError();
  return (
    <Page>
      <ErrorState error={error} onRetry={() => window.location.reload()} />
    </Page>
  );
}
