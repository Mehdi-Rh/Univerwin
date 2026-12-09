import {
  CircleAlert,
  CircleCheck,
  Info,
  LogIn,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { toasts, type ToastTone } from './toast-store';

const tones: Record<ToastTone, { icon: LucideIcon; color: string }> = {
  success: { icon: CircleCheck, color: 'text-emerald-600' },
  info: { icon: Info, color: 'text-indigo-600' },
  error: { icon: CircleAlert, color: 'text-rose-700' },
  warning: { icon: TriangleAlert, color: 'text-amber-700' },
  neutral: { icon: LogIn, color: 'text-slate-600' },
};

/** Toasts at the bottom inline-end corner, 5 s, in a polite live region (board 14). */
export function Toaster() {
  const items = useSyncExternalStore(toasts.subscribe, toasts.getSnapshot);
  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      role="region"
      className="pointer-events-none fixed end-4 bottom-4 z-50 flex w-[min(380px,calc(100%-2rem))] flex-col gap-2.5"
    >
      {items.map(({ id, tone, title, detail, action }) => {
        const { icon: Icon, color } = tones[tone];
        return (
          <div
            key={id}
            role="status"
            className="pointer-events-auto flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm leading-5 shadow-pop"
          >
            <Icon aria-hidden="true" className={`mt-0.5 size-4 shrink-0 ${color}`} />
            <div className="flex-1">
              <b className="block font-semibold">{title}</b>
              {detail}
            </div>
            {action && (
              <button
                type="button"
                onClick={() => {
                  toasts.dismiss(id);
                  action.onClick();
                }}
                className="-my-3 min-h-11 shrink-0 rounded-lg px-2 font-medium whitespace-nowrap text-indigo-600 hover:text-indigo-700"
              >
                {action.label}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
