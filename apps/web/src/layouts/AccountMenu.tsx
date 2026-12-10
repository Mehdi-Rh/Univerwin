import type { AuthMe, Role } from '@univerwin/contracts/types';
import { useEffect, useId, useRef, useState } from 'react';
import { useLogout } from '../app/use-logout';

/** "Sara Amrani" → "SA". */
export const nameInitials = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0] ?? '')
    .join('')
    .toUpperCase();

export const roleLabel = (role: Role): string => (role === 'admin' ? 'admin' : 'apprenant·e');

/** Avatar button and its menu (name, role, "Se déconnecter"); Escape or a click outside closes it. */
export function AccountMenu({ me }: { me: AuthMe }) {
  const [open, setOpen] = useState(false);
  const { logout, isPending } = useLogout();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const itemRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    itemRef.current?.focus();
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    return () => document.removeEventListener('mousedown', onPointer);
  }, [open]);

  return (
    <div
      ref={rootRef}
      className="relative"
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        setOpen(false);
        buttonRef.current?.focus();
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-label={`${nameInitials(me.name)}, Mon compte`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        className="size-10 rounded-full bg-indigo-50 text-[13px] font-semibold text-indigo-800 hover:bg-indigo-100"
      >
        {nameInitials(me.name)}
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Mon compte"
          className="absolute end-0 top-full z-30 mt-2 w-55 rounded-xl border border-slate-200 bg-white p-2 text-sm shadow-pop"
        >
          <div className="px-2.5 py-2">
            <b className="block">{me.name}</b>
            <span className="text-xs text-slate-500">{roleLabel(me.role)}</span>
          </div>
          <div className="my-1 h-px bg-slate-200" />
          <button
            ref={itemRef}
            type="button"
            role="menuitem"
            disabled={isPending}
            onClick={logout}
            className="min-h-10 w-full rounded-lg px-2.5 text-start hover:bg-slate-50 focus-visible:bg-slate-50"
          >
            Se déconnecter
          </button>
        </div>
      )}
    </div>
  );
}
