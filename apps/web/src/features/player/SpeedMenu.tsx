import { CircleCheck } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { cx } from '../../ui/cx';
import { speedLabel, SPEEDS } from './player-rules';

/** Speed menu, 1× to 2× only (P-07), keyboard friendly: arrows, Enter, Escape. */
export function SpeedMenu({
  speed,
  onChange,
}: {
  speed: number;
  onChange: (speed: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
  }, [open]);

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  const choose = (value: number) => {
    onChange(value);
    close();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLLIElement>, index: number) => {
    const options = list.current?.querySelectorAll<HTMLElement>('[role="option"]');
    const move = (to: number) => options?.[(to + SPEEDS.length) % SPEEDS.length]?.focus();
    switch (event.key) {
      case 'ArrowDown':
        move(index + 1);
        break;
      case 'ArrowUp':
        move(index - 1);
        break;
      case 'Enter':
      case ' ':
        choose(SPEEDS[index] ?? 1);
        break;
      case 'Escape':
      case 'Tab':
        close();
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  return (
    <>
      {open && (
        <div className="absolute end-4 bottom-14 w-50 rounded-lg bg-white p-1.5 text-slate-900 shadow-pop">
          <ul ref={list} role="listbox" aria-label="Vitesse de lecture">
            {SPEEDS.map((value, index) => (
              <li
                key={value}
                role="option"
                tabIndex={-1}
                aria-selected={value === speed}
                onClick={() => choose(value)}
                onKeyDown={(event) => onKeyDown(event, index)}
                className={cx(
                  'flex min-h-10 cursor-pointer items-center gap-2 rounded-md px-3 text-sm',
                  value === speed
                    ? 'bg-indigo-50 font-semibold text-indigo-800'
                    : 'hover:bg-slate-50',
                )}
              >
                <span className="inline-flex w-4.5">
                  {value === speed && <CircleCheck aria-hidden="true" className="size-4" />}
                </span>
                {speedLabel(value)}
              </li>
            ))}
          </ul>
          <p className="px-3 pt-1.5 pb-0.5 text-xs leading-4 text-slate-500">
            2× maximum : au-delà, le temps ne compte pas.
          </p>
        </div>
      )}
      <button
        ref={button}
        type="button"
        aria-label={`Vitesse ${speedLabel(speed)}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="h-11 min-w-11 px-2.5 text-[13px] font-semibold"
      >
        {speedLabel(speed)}
      </button>
    </>
  );
}
