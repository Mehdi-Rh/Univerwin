import type { HTMLAttributes } from 'react';
import { cx } from './cx';

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cx('rounded-xl border border-slate-200 bg-white shadow-card', className)}
      {...rest}
    />
  );
}

/** "Python débutant" → "PY" (board 0): shown when a course has no cover (L1). */
export const initials = (title: string): string => title.trim().slice(0, 2).toUpperCase();

/** Course cover: lazy image (R-ED-07), or the title's initials on the accent. */
export function CardCover({
  src,
  title,
  className,
  gradient,
}: {
  src?: string | null;
  title: string;
  /** Height class; 140 px by default. */
  className?: string;
  /** CSS `background-image` for the initials fallback (L1); flat accent when absent. */
  gradient?: string;
}) {
  return (
    <div
      className={cx('overflow-hidden bg-indigo-600', className ?? 'h-35')}
      style={gradient && !src ? { backgroundImage: gradient } : undefined}
    >
      {src ? (
        <img src={src} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
      ) : (
        <div
          aria-hidden="true"
          className="flex size-full items-center justify-center text-4xl font-bold text-indigo-50"
        >
          {initials(title)}
        </div>
      )}
    </div>
  );
}
