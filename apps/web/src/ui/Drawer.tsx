import { X } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { cx } from './cx';
import { useDialog } from './use-dialog';

type Props = {
  open: boolean;
  title: string;
  /** Called on Escape and the close button; the screen may ask to confirm unsaved changes (A11). */
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** 600 px instead of 448 px on desktop (board 11). */
  wide?: boolean;
};

/** Side panel on the inline-end side; full screen on mobile. */
export function Drawer({ open, title, onClose, children, footer, wide }: Props) {
  const ref = useDialog(open);
  const id = useId();
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className={cx(
        'ms-auto me-0 my-0 h-dvh max-h-none w-full max-w-none bg-white text-slate-900 shadow-pop backdrop:bg-slate-900/50',
        wide ? 'sm:max-w-150' : 'sm:max-w-md',
      )}
    >
      <div className="flex h-full flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 py-2 ps-5 pe-2">
          <h2 id={id} className="text-lg font-semibold">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Fermer"
            onClick={onClose}
            className="inline-flex size-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && (
          <footer className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
            {footer}
          </footer>
        )}
      </div>
    </dialog>
  );
}
