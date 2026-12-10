import type { AuthMe } from '@univerwin/contracts/types';
import { BookOpen, ChevronRight, LogOut, Menu } from 'lucide-react';
import { Fragment, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { useLogout } from '../app/use-logout';
import { cx } from '../ui/cx';
import { Drawer } from '../ui/Drawer';
import { roleLabel } from './AccountMenu';
import { Logo } from './Logo';

function AdminNav({ me, onNavigate }: { me: AuthMe; onNavigate?: () => void }) {
  const { logout, isPending } = useLogout();
  const item = 'flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 text-start no-underline';
  return (
    <>
      <NavLink
        to="/admin"
        onClick={onNavigate}
        className={({ isActive }) =>
          cx(
            item,
            isActive ? 'bg-slate-800 font-medium text-white' : 'text-slate-300 hover:text-white',
          )
        }
      >
        <BookOpen aria-hidden="true" className="size-4" />
        Formations
      </NavLink>
      <div className="mt-auto flex flex-col gap-1 border-t border-slate-800 pt-3">
        <span className="px-3 text-[13px] text-white">{me.name}</span>
        <span className="px-3 text-xs text-slate-300">{roleLabel(me.role)}</span>
        <button
          type="button"
          disabled={isPending}
          onClick={logout}
          className={cx(item, 'text-slate-300 hover:text-white')}
        >
          <LogOut aria-hidden="true" className="size-4 rtl:rotate-180" />
          Se déconnecter
        </button>
      </div>
    </>
  );
}

/** Admin shell: dark sidebar on desktop; on mobile a top bar whose menu opens a sheet. */
export function AdminLayout({ me }: { me: AuthMe }) {
  const [sheetOpen, setSheetOpen] = useState(false);
  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <nav
        aria-label="Admin"
        className="hidden w-55 shrink-0 flex-col gap-1 bg-slate-900 px-3 py-5 text-sm text-slate-300 md:flex"
      >
        <div className="mx-2 mb-5 text-white">
          <Logo to="/admin">Académie · Admin</Logo>
        </div>
        <AdminNav me={me} />
      </nav>
      <header className="flex items-center justify-between border-b border-slate-200 bg-white py-2 ps-4 pe-2 md:hidden">
        <Logo to="/admin">Académie · Admin</Logo>
        <button
          type="button"
          aria-label="Menu"
          aria-expanded={sheetOpen}
          onClick={() => setSheetOpen(true)}
          className="inline-flex size-11 items-center justify-center rounded-lg"
        >
          <Menu aria-hidden="true" className="size-6" />
        </button>
      </header>
      <Drawer open={sheetOpen} title="Menu" onClose={() => setSheetOpen(false)}>
        <nav
          aria-label="Admin"
          className="-m-5 flex min-h-[calc(100%+2.5rem)] flex-col gap-1 bg-slate-900 p-3 text-sm"
        >
          <AdminNav me={me} onNavigate={() => setSheetOpen(false)} />
        </nav>
      </Drawer>
      <div className="flex min-w-0 flex-1 flex-col">
        <Outlet />
      </div>
    </div>
  );
}

export type Crumb = { label: string; to?: string };

/** Each admin screen: top bar (breadcrumb + actions), then its content. */
export function AdminPage({
  crumbs,
  actions,
  children,
}: {
  crumbs: Crumb[];
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <div className="flex min-h-15 flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-2 md:px-8">
        <nav aria-label="Fil d'Ariane" className="flex min-w-0 items-center gap-1.5 text-sm">
          {crumbs.map((crumb, index) => (
            <Fragment key={crumb.label}>
              {index > 0 && (
                <ChevronRight
                  aria-hidden="true"
                  className="size-4 shrink-0 text-slate-500 rtl:rotate-180"
                />
              )}
              {crumb.to ? (
                <Link to={crumb.to} className="text-slate-600 no-underline hover:text-slate-900">
                  {crumb.label}
                </Link>
              ) : (
                <span aria-current="page" className="truncate font-medium text-slate-900">
                  {crumb.label}
                </span>
              )}
            </Fragment>
          ))}
        </nav>
        {actions}
      </div>
      <main id="main" className="flex flex-col gap-6 px-4 py-6 md:px-8 md:pt-7 md:pb-10">
        {children}
      </main>
    </>
  );
}
