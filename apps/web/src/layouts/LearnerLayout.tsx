import type { AuthMe } from '@univerwin/contracts/types';
import { LogOut, Menu } from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import { useLogout } from '../app/use-logout';
import { cx } from '../ui/cx';
import { Drawer } from '../ui/Drawer';
import { AccountMenu, roleLabel } from './AccountMenu';
import { Logo } from './Logo';

const links = [
  { to: '/', label: 'Mes formations', end: true },
  { to: '/catalogue', label: 'Catalogue', end: false },
];

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cx(
    'inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-medium no-underline',
    isActive ? 'bg-indigo-50 text-indigo-800' : 'text-slate-600 hover:text-slate-900',
  );

/** Learner top bar (P-12): Mes formations is the home; on mobile the links move into a sheet. */
export function LearnerLayout({ me }: { me: AuthMe }) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const { logout, isPending } = useLogout();
  return (
    <div className="min-h-dvh">
      <header className="border-b border-slate-200 bg-white">
        <div className="hidden items-center justify-between px-8 py-2.5 md:flex">
          <div className="flex items-center gap-7">
            <Logo to="/">Univerwin Académie</Logo>
            <nav aria-label="Principale" className="flex gap-1">
              {links.map((link) => (
                <NavLink key={link.to} to={link.to} end={link.end} className={linkClass}>
                  {link.label}
                </NavLink>
              ))}
            </nav>
          </div>
          <AccountMenu me={me} />
        </div>
        <div className="flex items-center justify-between py-2 ps-4 pe-2 md:hidden">
          <Logo to="/">Académie</Logo>
          <button
            type="button"
            aria-label="Menu"
            aria-expanded={sheetOpen}
            onClick={() => setSheetOpen(true)}
            className="inline-flex size-11 items-center justify-center rounded-lg"
          >
            <Menu aria-hidden="true" className="size-6" />
          </button>
        </div>
      </header>
      <Drawer open={sheetOpen} title="Menu" onClose={() => setSheetOpen(false)}>
        <nav aria-label="Principale" className="flex flex-col gap-1">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={linkClass}
              onClick={() => setSheetOpen(false)}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-6 border-t border-slate-200 pt-4 text-sm">
          <b className="block">{me.name}</b>
          <span className="text-xs text-slate-500">{roleLabel(me.role)}</span>
          <button
            type="button"
            disabled={isPending}
            onClick={logout}
            className="mt-3 flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-start hover:bg-slate-50"
          >
            <LogOut aria-hidden="true" className="size-4 rtl:rotate-180" />
            Se déconnecter
          </button>
        </div>
      </Drawer>
      <main id="main" className="mx-auto w-full max-w-[1200px] px-4 py-6 md:px-8 md:py-8">
        <Outlet />
      </main>
    </div>
  );
}
