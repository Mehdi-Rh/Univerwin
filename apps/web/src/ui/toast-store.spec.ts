import { describe, expect, it } from 'vitest';
import { createToastStore, TOAST_MS } from './toast-store';

function setup() {
  const timers: { fn: () => void; ms: number }[] = [];
  const store = createToastStore((fn, ms) => timers.push({ fn, ms }));
  return { store, timers };
}

describe('toast store', () => {
  it('shows a toast and removes it after 5 s', () => {
    const { store, timers } = setup();
    store.show({ tone: 'success', title: 'Modifications enregistrées' });
    expect(store.getSnapshot()).toHaveLength(1);
    expect(timers[0]?.ms).toBe(TOAST_MS);
    timers[0]?.fn();
    expect(store.getSnapshot()).toHaveLength(0);
  });

  it('builds a toast from the P-11 map, with an optional action', () => {
    const { store } = setup();
    const action = { label: 'Ouvrir le quiz', onClick: () => undefined };
    store.showProblem({ status: 409, code: 'quiz_not_answered' }, action);
    expect(store.getSnapshot()[0]).toMatchObject({
      tone: 'warning',
      title: "Quiz à faire d'abord",
      action,
    });
  });

  it('notifies subscribers until they unsubscribe', () => {
    const { store } = setup();
    let calls = 0;
    const unsubscribe = store.subscribe(() => calls++);
    const id = store.show({ tone: 'info', title: 'Reprise à 3:24' });
    store.dismiss(id);
    unsubscribe();
    store.show({ tone: 'info', title: 'Encore' });
    expect(calls).toBe(2);
  });
});
