import { problemMessage, type ProblemTone } from '../api/problem-messages';

export type ToastTone = ProblemTone | 'success';

export type ToastInput = {
  tone: ToastTone;
  title: string;
  detail?: string;
  action?: { label: string; onClick: () => void };
};

export type Toast = ToastInput & { id: number };

export const TOAST_MS = 5000;

type Listener = () => void;

/** UI-only store (R-FE-04): the toasts on screen, never server data. */
export function createToastStore(schedule: (fn: () => void, ms: number) => void = setTimeout) {
  let toasts: readonly Toast[] = [];
  let nextId = 1;
  const listeners = new Set<Listener>();
  const emit = () => listeners.forEach((listener) => listener());

  const dismiss = (id: number) => {
    toasts = toasts.filter((t) => t.id !== id);
    emit();
  };

  const show = (input: ToastInput): number => {
    const id = nextId++;
    toasts = [...toasts, { ...input, id }];
    emit();
    schedule(() => dismiss(id), TOAST_MS);
    return id;
  };

  return {
    show,
    dismiss,
    /** A toast from the P-11 map, for any error a request threw. */
    showProblem: (error: unknown, action?: ToastInput['action']) => {
      const { title, detail, tone } = problemMessage(error);
      return show({ tone, title, detail, action });
    },
    getSnapshot: () => toasts,
    subscribe: (listener: Listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export type ToastStore = ReturnType<typeof createToastStore>;

export const toasts = createToastStore();
