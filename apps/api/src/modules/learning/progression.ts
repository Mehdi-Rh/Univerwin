// Anti-skip rules (brief §5, A-28…A-33). Pure: no I/O, the caller loads and saves the row.
// File: the rules that decide how much of a video counts as "watched", and the course progress %.
// "Anti-skip" means: a learner cannot jump to the end of a video and get it counted as watched.
// Every function here is pure: it does not read the database and does not save anything.

/**
 * What the server remembers about one learner and one video (one row of `video_progress`).
 * - lastPosition: the last position the player reported, in seconds. Used to resume the video.
 * - creditedSeconds: how many seconds the server counts as watched. The learner cannot seek past this point.
 * - lastSeq: the number of the last report accepted. Older reports are ignored.
 * - lastReportAt: when the server got the last report. Used to measure real time.
 * - completedAt: when the video became "completed" (90 % watched). null = not yet. Never goes back to null.
 */
export interface ProgressState {
  lastPosition: number;
  creditedSeconds: number;
  lastSeq: number;
  lastReportAt: Date;
  completedAt: Date | null;
}

/**
 * One report sent by the video player (about every 15 seconds).
 * - position: where the player is now, in seconds.
 * - clientSeq: a number that grows with each report (the player's clock in milliseconds). It puts the reports in order.
 */
export interface ProgressReport {
  position: number;
  clientSeq: number;
}

/**
 * A quiz inside a video: the video stops at `atSecond` until the learner answers it.
 * `submitted` is true when the learner has already answered it once.
 */
export interface QuizGate {
  quizId: string;
  atSecond: number;
  submitted: boolean;
}

/** What the rules need to know about the video: its length and its in-video quizzes. */
export interface VideoRules {
  durationSeconds: number;
  quizGates: readonly QuizGate[];
}

/**
 * What happened to a report:
 * - 'ignored': the report was old or a copy. Nothing changed.
 * - 'credited': the report was accepted.
 * - 'quiz_not_answered': the report went past a quiz the learner has not answered. The position was stopped at the quiz.
 */
export type ReportOutcome =
  | { kind: 'ignored' }
  | { kind: 'credited' }
  | { kind: 'quiz_not_answered'; quizId: string; atSecond: number };

/** The new state to save, and what happened to the report. */
export interface ReportResult {
  state: ProgressState;
  outcome: ReportOutcome;
}

/** The video can count as watched at most 2 × faster than real time (so watching at 2× speed still counts). */
const SPEED_ALLOWANCE = 2;

/**
 * Applies one player report to the saved state, and returns the new state.
 * `state` is null when the learner has no row yet for this video: that report is the baseline (A-29).
 * Steps:
 * 1. If the report is older than the last accepted one (clientSeq too small), ignore it.
 * 2. If the report goes past an in-video quiz that is not answered, stop the position at the quiz.
 * 3. Add watched time: never more than 2 × the real time since the last report.
 * 4. Mark the video completed when 90 % is watched. Once completed, it stays completed.
 * The first report (state = null) only starts the clock: it counts 0 seconds as watched.
 * Does not read or save anything: the caller (progress.service.ts) loads and saves the row.
 */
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
/**
 * Says how many new seconds count as watched for this report.
 * It is the smallest of:
 * - how far the player went past the watched point (position − creditedSeconds), and
 * - 2 × the real seconds since the last report (measured by the server, not by the browser).
 * Never negative: going back in the video adds 0, and never removes watched time.
 * Example: 10 real seconds passed and the player says it jumped 60 seconds ahead: only 20 seconds count.
 */
function creditFor(state: ProgressState, position: number, now: Date): number {
  const elapsedSeconds = (now.getTime() - state.lastReportAt.getTime()) / 1000;
  const claimed = position - state.creditedSeconds;
  return Math.max(0, Math.min(claimed, SPEED_ALLOWANCE * elapsedSeconds));
}

// A-32: the first unsubmitted in-video quiz the report goes past.
/**
 * Finds the first in-video quiz that blocks this position:
 * a quiz not answered yet, placed before the reported position.
 * Returns undefined when nothing blocks. Quizzes already answered never block.
 */
function blockingGate(gates: readonly QuizGate[], position: number): QuizGate | undefined {
  return gates
    .filter((gate) => !gate.submitted && gate.atSecond < position)
    .sort((a, b) => a.atSecond - b.atSecond)[0];
}

// A-33. Compared as ×10 vs ×9 because 0.9 * 13 = 11.700000000000001 would miss an exact 90 %.
/** Says if a video is completed: at least 90 % of its length counts as watched. */
function isCompleted(creditedSeconds: number, durationSeconds: number): boolean {
  return creditedSeconds * 10 >= durationSeconds * 9;
}

/**
 * One item of a course, for the progress %: a video or a quiz.
 * - deleted: the item (or its chapter) was deleted. It does not count.
 * - ready (video): the video file is checked and can be played. A video that is not ready does not count.
 * - required (quiz): the quiz must be passed to finish the course. Optional quizzes do not count.
 */
export type ProgressItem =
  | { kind: 'video'; deleted: boolean; ready: boolean; completed: boolean }
  | { kind: 'quiz'; deleted: boolean; required: boolean; passed: boolean };

/**
 * A-14: course progress % from live, ready videos and live required quizzes; same for learner and stats.
 * Gives the course progress, from 0 to 100 (rounded down).
 * Formula: (completed videos + passed required quizzes) / (videos + required quizzes) × 100.
 * Counts only items that are not deleted, ready videos and required quizzes.
 * A course with nothing to count gives 0.
 * The learner pages and the admin statistics both use this function, so they always show the same number.
 */
export function courseProgress(items: readonly ProgressItem[]): number {
  const counted = items.filter(counts);
  if (counted.length === 0) return 0;
  const done = counted.filter((item) => (item.kind === 'video' ? item.completed : item.passed));
  return Math.floor((done.length * 100) / counted.length);
}

/** Says if an item counts in the progress %: not deleted, and a ready video or a required quiz. */
function counts(item: ProgressItem): boolean {
  if (item.deleted) return false;
  return item.kind === 'video' ? item.ready : item.required;
}
