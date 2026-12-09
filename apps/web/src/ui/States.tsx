import { useQueryClient } from '@tanstack/react-query';
import { authGetMeQueryKey } from '@univerwin/contracts/query';
import type { AuthMe } from '@univerwin/contracts/types';
import { CircleAlert, Inbox, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { problemMessage, type ProblemAction } from '../api/problem-messages';
import { homeFor, loginPath } from '../app/session';
import { Button, buttonClass } from './Button';
import { Card } from './Card';
import { cx } from './cx';

/** Grey block shaped like the content; no full-page spinner (06c). */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cx('animate-pulse rounded-md bg-slate-200 motion-reduce:animate-none', className)}
    />
  );
}

/** Wraps skeletons so screen readers hear one "Chargement". */
export function Loading({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div role="status" aria-busy="true" aria-label="Chargement" className={className}>
      {children}
    </div>
  );
}

type EmptyProps = { title: string; text?: string; action?: ReactNode; icon?: LucideIcon };

export function EmptyState({ title, text, action, icon: Icon = Inbox }: EmptyProps) {
  return (
    <Card className="flex flex-col items-center gap-2 px-6 py-8 text-center">
      <Icon aria-hidden="true" className="size-6 text-slate-500" />
      <h3 className="mt-1 text-lg font-semibold">{title}</h3>
      {text && <p className="text-[15px] text-slate-600">{text}</p>}
      {action && <div className="mt-2">{action}</div>}
    </Card>
  );
}

function ProblemActionButton({ action, onRetry }: { action: ProblemAction; onRetry?: () => void }) {
  const queryClient = useQueryClient();
  const location = useLocation();
  const me = queryClient.getQueryData<AuthMe>(authGetMeQueryKey());
  const linkClass = buttonClass('secondary');
  switch (action) {
    case 'retry':
      return onRetry ? (
        <Button variant="secondary" onClick={onRetry}>
          Réessayer
        </Button>
      ) : null;
    case 'catalogue':
      return (
        <Link to="/catalogue" className={linkClass}>
          Voir le catalogue
        </Link>
      );
    case 'home':
      return (
        <Link to={homeFor(me?.role ?? 'learner')} className={linkClass}>
          Retour à l'accueil
        </Link>
      );
    case 'login':
      return (
        <Link to={loginPath(location.pathname + location.search)} className={linkClass}>
          Se connecter
        </Link>
      );
    case null:
      return null;
  }
}

type ErrorProps = {
  error: unknown;
  onRetry?: () => void;
  /** A screen-specific title, e.g. "Impossible de charger les formations." */
  title?: string;
  variant?: 'card' | 'inline';
};

/** Error view from the P-11 map: French message and the code's action. */
export function ErrorState({ error, onRetry, title, variant = 'card' }: ErrorProps) {
  const message = problemMessage(error);
  const action = <ProblemActionButton action={message.action} onRetry={onRetry} />;
  if (variant === 'inline') {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-rose-50 px-4 py-3.5 text-sm text-rose-700"
      >
        <span>{title ?? message.title}</span>
        {action}
      </div>
    );
  }
  return (
    <Card role="alert" className="flex flex-col items-center gap-2 px-6 py-8 text-center">
      <CircleAlert aria-hidden="true" className="size-6 text-rose-700" />
      <h3 className="mt-1 text-lg font-semibold">{title ?? message.title}</h3>
      <p className="mb-2 text-[15px] text-slate-600">{message.detail}</p>
      {action}
    </Card>
  );
}

/** "Charger plus" for cursor pages; gone when there is no next page. */
export function LoadMore({
  hasMore,
  loading,
  onClick,
}: {
  hasMore: boolean;
  loading: boolean;
  onClick: () => void;
}) {
  if (!hasMore) return null;
  return (
    <div className="flex justify-center">
      <Button variant="secondary" loading={loading} onClick={onClick}>
        Charger plus
      </Button>
    </div>
  );
}
