import type { ReactNode } from 'react';
import { House } from 'lucide-react';
import { Link, useRouteError } from 'react-router';
import { buttonClass } from '../ui/Button';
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
      {/* Outside both layouts: without this, a crash leaves only "Réessayer". "/" picks the role's home. */}
      <Link to="/" className={buttonClass('ghost', 'mt-4 self-center')}>
        <House aria-hidden="true" className="size-4" />
        Retour à l'accueil
      </Link>
    </Page>
  );
}
