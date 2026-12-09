import { problemCode } from '../../api/problem-messages';

export type Report = { position: number; clientSeq: number };

/** sent: done · retry: keep it and try again later · drop: the server refused it for good. */
export type SendOutcome = 'sent' | 'retry' | 'drop';

export const RETRY_MS = 5000;

/** A failed network call or a 5xx may pass later (EDU-7); any other answer will not change. */
export function failureOutcome(error: unknown): Exclude<SendOutcome, 'sent'> {
  const code = problemCode(error);
  return code === 'network_error' || code === 'service_unavailable' || code === 'internal_error'
    ? 'retry'
    : 'drop';
}

/** `clientSeq` is the ms clock, but always grows, so the server never sees two equal numbers. */
export const nextSeq = (last: number, now: number): number => Math.max(now, last + 1);

type Deps = {
  send: (report: Report) => Promise<SendOutcome>;
  /** `waiting` = reports are held after a failure ("Hors ligne" pill). */
  onWaitingChange: (waiting: boolean) => void;
  now?: () => number;
  schedule?: (fn: () => void, ms: number) => void;
};

/** Sends reports one at a time, in order; keeps them through a network drop and retries (L11, EDU-7). */
export function createReportQueue({
  send,
  onWaitingChange,
  now = Date.now,
  schedule = setTimeout,
}: Deps) {
  const queue: Report[] = [];
  let lastSeq = 0;
  let sending = false;
  let waiting = false;
  let retryPlanned = false;

  const setWaiting = (value: boolean) => {
    if (value === waiting) return;
    waiting = value;
    onWaitingChange(value);
  };

  const flush = async (): Promise<void> => {
    if (sending) return;
    sending = true;
    try {
      for (let report = queue[0]; report; report = queue[0]) {
        const outcome = await send(report);
        if (outcome === 'retry') {
          setWaiting(true);
          if (!retryPlanned) {
            retryPlanned = true;
            schedule(() => {
              retryPlanned = false;
              void flush();
            }, RETRY_MS);
          }
          return;
        }
        queue.shift();
      }
      setWaiting(false);
    } finally {
      sending = false;
    }
  };

  return {
    push(position: number): Promise<void> {
      lastSeq = nextSeq(lastSeq, now());
      queue.push({ position, clientSeq: lastSeq });
      // While held, wait for the planned retry or the `online` event instead of hammering the network.
      return waiting ? Promise.resolve() : flush();
    },
    flush,
    pending: (): readonly Report[] => queue,
  };
}

export type ReportQueue = ReturnType<typeof createReportQueue>;
