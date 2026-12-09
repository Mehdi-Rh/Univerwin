import { useId, type ReactNode } from 'react';

/** Shown on hover and keyboard focus; the wrapper is focusable so a disabled control can still explain why (A8). */
export function Tooltip({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  return (
    <span tabIndex={0} aria-describedby={id} className="group relative inline-flex rounded-lg">
      {children}
      <span
        role="tooltip"
        id={id}
        className="invisible absolute start-0 top-full z-40 mt-2 w-max max-w-64 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-pop group-hover:visible group-focus-within:visible"
      >
        {label}
      </span>
    </span>
  );
}
