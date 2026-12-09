// Anti-skip rules (brief §5, A-28…A-33). Pure: no I/O, the caller loads and saves the row.

export interface ProgressState {
  lastPosition: number;
  creditedSeconds: number;
  lastSeq: number;
  lastReportAt: Date;
  completedAt: Date | null;
}

export interface ProgressReport {
  position: number;
  clientSeq: number;
}

export interface QuizGate {
  quizId: string;
  atSecond: number;
  submitted: boolean;
}

export interface VideoRules {
  durationSeconds: number;
  quizGates: readonly QuizGate[];
}

export type ReportOutcome =
  | { kind: 'ignored' }
  | { kind: 'credited' }
  | { kind: 'quiz_not_answered'; quizId: string; atSecond: number };

export interface ReportResult {
  state: ProgressState;
  outcome: ReportOutcome;
}

const SPEED_ALLOWANCE = 2;

/** `state` is null when the learner has no row yet for this video: that report is the baseline (A-29). */
export function applyReport(
  state: ProgressState | null,
  report: ProgressReport,
  now: Date,
  video: VideoRules,
): ReportResult {
  if (state && report.clientSeq <= state.lastSeq) return { state, outcome: { kind: 'ignored' } };

  const gate = blockingGate(video.quizGates, report.position);
  const position = gate ? gate.atSecond : report.position;
  const credited = state ? state.creditedSeconds + creditFor(state, position, now) : 0;
  const lastReportAt = state && state.lastReportAt > now ? state.lastReportAt : now;

  return {
    state: {
      lastPosition: position,
      creditedSeconds: credited,
      lastSeq: report.clientSeq,
      lastReportAt,
      completedAt:
        state?.completedAt ?? (isCompleted(credited, video.durationSeconds) ? now : null),
    },
    outcome: gate
      ? { kind: 'quiz_not_answered', quizId: gate.quizId, atSecond: gate.atSecond }
      : { kind: 'credited' },
  };
}

// A-30: credit only moves past the credited point, at most 2x the server-measured time.
function creditFor(state: ProgressState, position: number, now: Date): number {
  const elapsedSeconds = (now.getTime() - state.lastReportAt.getTime()) / 1000;
  const claimed = position - state.creditedSeconds;
  return Math.max(0, Math.min(claimed, SPEED_ALLOWANCE * elapsedSeconds));
}

// A-32: the first unsubmitted in-video quiz the report goes past.
function blockingGate(gates: readonly QuizGate[], position: number): QuizGate | undefined {
  return gates
    .filter((gate) => !gate.submitted && gate.atSecond < position)
    .sort((a, b) => a.atSecond - b.atSecond)[0];
}

// A-33. Compared as ×10 vs ×9 because 0.9 * 13 = 11.700000000000001 would miss an exact 90 %.
function isCompleted(creditedSeconds: number, durationSeconds: number): boolean {
  return creditedSeconds * 10 >= durationSeconds * 9;
}

export type ProgressItem =
  | { kind: 'video'; deleted: boolean; ready: boolean; completed: boolean }
  | { kind: 'quiz'; deleted: boolean; required: boolean; passed: boolean };

/** A-14: course progress % from live, ready videos and live required quizzes; same for learner and stats. */
export function courseProgress(items: readonly ProgressItem[]): number {
  const counted = items.filter(counts);
  if (counted.length === 0) return 0;
  const done = counted.filter((item) => (item.kind === 'video' ? item.completed : item.passed));
  return Math.floor((done.length * 100) / counted.length);
}

function counts(item: ProgressItem): boolean {
  if (item.deleted) return false;
  return item.kind === 'video' ? item.ready : item.required;
}
