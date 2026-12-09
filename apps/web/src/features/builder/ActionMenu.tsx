import type { LucideIcon } from 'lucide-react';
import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { cx } from '../../ui/cx';

export type MenuItem = {
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
  hint?: string;
  danger?: boolean;
  disabled?: boolean;
  /** Draws a line above the item (board 10: delete sits apart). */
  separated?: boolean;
};

type Props = {
  items: MenuItem[];
  /** Content of the trigger button: an icon (then give `label`) or words. */
  trigger: ReactNode;
  triggerClassName: string;
  label?: string;
};

/** Menu button (WAI-ARIA pattern): arrows move, Escape closes and gives focus back. */
export function ActionMenu({ items, trigger, triggerClassName, label }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus();
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const entries = [...(root.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])];
    const at = entries.indexOf(document.activeElement as HTMLElement);
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step) {
      event.preventDefault();
      entries[(at + step + entries.length) % entries.length]?.focus();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div ref={root} className="relative" onKeyDown={open ? onKeyDown : undefined}>
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((value) => !value)}
        className={triggerClassName}
      >
        {trigger}
      </button>
      {open && (
        <div
          id={id}
          role="menu"
          className="absolute end-0 top-full z-20 mt-2 flex w-70 flex-col rounded-xl border border-slate-200 bg-white p-1.5 shadow-pop"
        >
          {items.map((item) => (
            <Fragment key={item.label}>
              {item.separated && <div role="separator" className="my-1 h-px bg-slate-200" />}
              <button
                type="button"
                role="menuitem"
                tabIndex={-1}
                aria-disabled={item.disabled || undefined}
                onClick={() => {
                  if (item.disabled) return;
                  close();
                  item.onSelect();
                }}
                className={cx(
                  'flex min-h-11 w-full items-start gap-2.5 rounded-lg px-2.5 py-1.5 text-start text-sm font-medium focus:bg-slate-100',
                  item.danger
                    ? 'text-rose-700 hover:bg-rose-50 focus:bg-rose-50'
                    : 'hover:bg-slate-50',
                  item.disabled
                    ? 'cursor-not-allowed text-slate-500'
                    : !item.danger && 'text-slate-900',
                )}
              >
                <item.icon aria-hidden="true" className="mt-0.5 size-4.5 shrink-0" />
                <span className="flex flex-col">
                  {item.label}
                  {item.hint && (
                    <span className="text-xs font-normal text-slate-600">{item.hint}</span>
                  )}
                </span>
              </button>
            </Fragment>
          ))}
        </div>
      )}
    </div>
  );
}
