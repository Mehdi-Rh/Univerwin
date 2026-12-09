import type { ButtonHTMLAttributes } from 'react';
import { cx } from './cx';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-indigo-600 text-white hover:bg-indigo-700',
  secondary: 'border border-border-strong bg-white text-slate-900 hover:bg-slate-50',
  ghost: 'bg-transparent px-3.5 text-indigo-600 hover:bg-indigo-50 hover:text-indigo-700',
  danger: 'bg-rose-600 text-white hover:bg-rose-700',
};

/** Shared with links styled as buttons (e.g. "Voir le catalogue"). */
export const buttonClass = (variant: ButtonVariant = 'primary', className?: string) =>
  cx(
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4.5 text-sm font-medium no-underline transition-colors duration-150',
    'disabled:cursor-not-allowed disabled:border-0 disabled:bg-slate-200 disabled:text-slate-500',
    variants[variant],
    className,
  );

export function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent opacity-80"
    />
  );
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  loading?: boolean;
};

/** While loading the button ignores clicks, so a double click sends one request. */
export function Button({ variant, loading = false, className, children, onClick, ...rest }: Props) {
  return (
    <button
      type="button"
      {...rest}
      onClick={loading ? undefined : onClick}
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      className={cx(buttonClass(variant, className), loading && 'cursor-wait opacity-85')}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}
