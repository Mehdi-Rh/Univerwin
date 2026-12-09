import { ArrowUpDown, ChevronDown, ChevronUp } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from './cx';

export type SortDir = 'asc' | 'desc';
export type Sort<K extends string> = { key: K; dir: SortDir };

/** Same column flips the direction; a new column starts descending (biggest progress, latest activity first). */
export const nextSort = <K extends string>(current: Sort<K> | undefined, key: K): Sort<K> =>
  current?.key === key
    ? { key, dir: current.dir === 'asc' ? 'desc' : 'asc' }
    : { key, dir: 'desc' };

export type Column<T, K extends string> = {
  key: K;
  header: string;
  cell: (row: T) => ReactNode;
  sortable?: boolean;
};

type Props<T, K extends string> = {
  caption: string;
  columns: Column<T, K>[];
  rows: T[];
  rowKey: (row: T) => string;
  sort?: Sort<K>;
  onSort?: (sort: Sort<K>) => void;
};

const ariaSort = (dir: SortDir) => (dir === 'asc' ? 'ascending' : 'descending');

/** Sticky header; on small screens it scrolls sideways with the first column pinned. */
export function DataTable<T, K extends string>({
  caption,
  columns,
  rows,
  rowKey,
  sort,
  onSort,
}: Props<T, K>) {
  return (
    <div className="max-h-[70vh] overflow-auto rounded-xl border border-slate-200 bg-white shadow-card">
      <table className="w-full border-collapse">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((column, index) => {
              const active = sort?.key === column.key;
              const Icon = !active ? ArrowUpDown : sort.dir === 'asc' ? ChevronUp : ChevronDown;
              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={active ? ariaSort(sort.dir) : undefined}
                  className={cx(
                    'sticky top-0 z-10 border-b border-slate-200 bg-slate-50 px-4 py-3 text-start text-xs font-semibold tracking-[.04em] whitespace-nowrap text-slate-600 uppercase',
                    index === 0 && 'start-0 z-20',
                  )}
                >
                  {column.sortable && onSort ? (
                    <button
                      type="button"
                      onClick={() => onSort(nextSort(sort, column.key))}
                      className="-mx-1 inline-flex items-center gap-1 rounded px-1 uppercase hover:text-slate-900"
                    >
                      {column.header}
                      <Icon aria-hidden="true" className="size-3.5" />
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} className="hover:bg-slate-50">
              {columns.map((column, index) => (
                <td
                  key={column.key}
                  className={cx(
                    'border-b border-slate-200 px-4 py-3 align-middle text-sm tabular-nums',
                    index === 0 && 'sticky start-0 bg-white',
                  )}
                >
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
