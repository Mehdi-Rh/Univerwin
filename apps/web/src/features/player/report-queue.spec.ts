import { describe, expect, it, vi } from 'vitest';
import {
  createReportQueue,
  failureOutcome,
  nextSeq,
  RETRY_MS,
  type Report,
  type SendOutcome,
} from './report-queue';

function setup(outcomes: SendOutcome[] = []) {
  const sent: Report[] = [];
  const waiting: boolean[] = [];
  const timers: { fn: () => void; ms: number }[] = [];
  let clock = 1000;
  const queue = createReportQueue({
    send: (report) => {
      sent.push(report);
      return Promise.resolve(outcomes.shift() ?? 'sent');
    },
    onWaitingChange: (value) => waiting.push(value),
    now: () => clock,
    schedule: (fn, ms) => timers.push({ fn, ms }),
  });
  return { queue, sent, waiting, timers, tick: (ms: number) => (clock += ms) };
}

describe('report queue', () => {
  it('sends each report with a growing ms clock as clientSeq', async () => {
    const { queue, sent, tick } = setup();
    await queue.push(0);
    await queue.push(15);
    tick(15_000);
    await queue.push(30);
    expect(sent).toEqual([
      { position: 0, clientSeq: 1000 },
      { position: 15, clientSeq: 1001 },
      { position: 30, clientSeq: 16_000 },
    ]);
    expect(queue.pending()).toHaveLength(0);
  });

  it('keeps reports through a network drop, then flushes them in order', async () => {
    const { queue, sent, waiting, timers } = setup(['retry']);
    await queue.push(10);
    expect(waiting).toEqual([true]);
    await queue.push(20);
    await queue.push(30);
    expect(queue.pending().map((r) => r.position)).toEqual([10, 20, 30]);

    await queue.flush();
    expect(sent.map((r) => r.position)).toEqual([10, 10, 20, 30]);
    expect(queue.pending()).toHaveLength(0);
    expect(waiting).toEqual([true, false]);
    expect(timers).toHaveLength(1);
  });

  it('plans one retry after a failure and retries on its own', async () => {
    const { queue, sent, timers } = setup(['retry', 'retry']);
    await queue.push(10);
    expect(timers).toEqual([{ fn: expect.any(Function) as () => void, ms: RETRY_MS }]);
    timers[0]?.fn();
    await vi.waitFor(() => expect(timers).toHaveLength(2));
    timers[1]?.fn();
    await vi.waitFor(() => expect(queue.pending()).toHaveLength(0));
    expect(sent).toHaveLength(3);
  });

  it('drops a report the server refused for good and goes on', async () => {
    const { queue, sent, waiting } = setup(['drop']);
    await queue.push(10);
    await queue.push(20);
    expect(sent.map((r) => r.position)).toEqual([10, 20]);
    expect(queue.pending()).toHaveLength(0);
    expect(waiting).toEqual([]);
  });

  it('never sends two reports at once', async () => {
    let release: () => void = () => undefined;
    let inFlight = 0;
    let maxInFlight = 0;
    const queue = createReportQueue({
      send: () => {
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        return new Promise<SendOutcome>((resolve) => {
          release = () => {
            inFlight -= 1;
            resolve('sent');
          };
        });
      },
      onWaitingChange: () => undefined,
    });
    const first = queue.push(1);
    void queue.push(2);
    release();
    await vi.waitFor(() => expect(queue.pending()).toHaveLength(1));
    release();
    await first;
    await vi.waitFor(() => expect(queue.pending()).toHaveLength(0));
    expect(maxInFlight).toBe(1);
  });

  it.each([
    [new TypeError('Failed to fetch'), 'retry'],
    [{ status: 503, code: 'service_unavailable' }, 'retry'],
    [{ status: 500, code: 'internal_error' }, 'retry'],
    [{ status: 409, code: 'quiz_not_answered' }, 'drop'],
    [{ status: 404, code: 'video_not_found' }, 'drop'],
    [{ status: 422, code: 'validation_failed' }, 'drop'],
  ])('failure %o → %s', (error, outcome) => {
    expect(failureOutcome(error)).toBe(outcome);
  });

  it('clientSeq grows even when the clock does not', () => {
    expect(nextSeq(0, 500)).toBe(500);
    expect(nextSeq(500, 500)).toBe(501);
    expect(nextSeq(900, 400)).toBe(901);
  });
});
