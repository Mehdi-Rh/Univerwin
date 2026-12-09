import { Link } from 'react-router';
import { cx } from './cx';

export type TabItem = { to: string; label: string; active: boolean };

/** Tabs are links (status filter, course sections), so each tab has its own URL. */
export function Tabs({ label, items }: { label: string; items: TabItem[] }) {
  return (
    <nav aria-label={label} className="flex gap-5 overflow-x-auto border-b border-slate-200">
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          aria-current={item.active ? 'page' : undefined}
          className={cx(
            '-mb-px inline-flex min-h-11 items-center border-b-2 px-1 text-sm font-medium whitespace-nowrap no-underline',
            item.active
              ? 'border-indigo-600 text-indigo-700'
              : 'border-transparent text-slate-600 hover:text-slate-900',
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
