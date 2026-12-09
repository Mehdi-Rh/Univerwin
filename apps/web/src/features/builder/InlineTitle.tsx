import { useRef, useState } from 'react';
import { TITLE_MAX } from '../admin/new-course-logic';
import { renamedTitle } from './builder-logic';

type Props = {
  value: string;
  /** Accessible name of the field, e.g. "Titre du chapitre". */
  label: string;
  onSave: (title: string) => void;
  /** `keyboard`: ended with Enter or Escape, so focus should go back to the trigger. */
  onDone: (keyboard: boolean) => void;
};

/** Inline rename (board 9 · 3): Enter or leaving the field saves, Escape cancels. */
export function InlineTitle({ value, label, onSave, onDone }: Props) {
  const [text, setText] = useState(value);
  // Escape blurs the field too: this keeps that blur from saving.
  const finished = useRef(false);

  const finish = (save: boolean, keyboard = false) => {
    if (finished.current) return;
    finished.current = true;
    const title = save ? renamedTitle(text, value) : null;
    if (title) onSave(title);
    onDone(keyboard);
  };

  return (
    <span className="flex min-w-0 flex-1 basis-48 flex-wrap items-center gap-x-3 gap-y-1">
      <input
        // The field appears because the admin asked to rename: focus goes straight to it.
        autoFocus
        aria-label={label}
        value={text}
        maxLength={TITLE_MAX}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => finish(true)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') finish(true, true);
          if (event.key === 'Escape') {
            event.preventDefault();
            finish(false, true);
          }
        }}
        className="min-h-10 min-w-0 flex-1 rounded-lg border border-indigo-600 bg-white px-3 text-[15px] font-medium text-slate-900"
      />
      <span className="text-xs font-normal text-slate-600">
        Entrée pour valider · Échap pour annuler
      </span>
    </span>
  );
}
