import { TriangleAlert } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { Button } from './Button';
import { useDialog } from './use-dialog';

type Props = {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/** Confirmation (board 14): says what happens, and what is kept (A12). */
export function Dialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Annuler',
  tone = 'primary',
  loading,
  onConfirm,
  onCancel,
}: Props) {
  const ref = useDialog(open);
  const id = useId();
  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-text`}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      className="m-auto w-[min(440px,calc(100%-2rem))] rounded-xl bg-white p-6 text-slate-900 shadow-pop backdrop:bg-slate-900/50"
    >
      <div className="flex flex-col gap-3">
        <TriangleAlert aria-hidden="true" className="size-6 text-rose-700" />
        <h2 id={`${id}-title`} className="text-lg leading-[26px] font-semibold">
          {title}
        </h2>
        <p id={`${id}-text`} className="text-[15px] leading-6 text-slate-600">
          {description}
        </p>
        <div className="mt-2 flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button variant={tone} loading={loading} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
