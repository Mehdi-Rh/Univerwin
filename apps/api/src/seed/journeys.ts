import type { Insertable, Transaction } from 'kysely';
import {
  buildSnapshot,
  score,
  type Answer,
  type QuizToScore,
} from '../modules/assessment/scoring.js';
import { applyReport, type ProgressState } from '../modules/learning/progression.js';
import type { DB, QuizAttempts } from '../shared/db/types.js';
import { newId } from '../shared/db/uuid.js';
import type { SeededContent } from './content.js';
import { SEED_JOURNEYS, type SeedJourney, type SeedStep } from './story.js';

export interface SeededEnrollment {
  id: string;
  lastActivityAt: Date;
}

interface Played {
  enrolledAt: Date;
  lastActivityAt: Date;
  progress: Map<string, ProgressState>;
  attempts: Omit<Insertable<QuizAttempts>, 'enrollmentId'>[];
}

const SECOND_MS = 1000;
const HOUR_MS = 60 * 60 * SECOND_MS;
const DAY_MS = 24 * HOUR_MS;
// The player reports every few seconds at 1× speed; a quiz takes about a minute.
const REPORT_EVERY_SECONDS = 5;
const QUIZ_SECONDS = 75;

export async function insertJourneys(
  trx: Transaction<DB>,
  content: SeededContent,
  now: Date,
): Promise<SeededEnrollment[]> {
  const enrollments: SeededEnrollment[] = [];
  for (const journey of SEED_JOURNEYS) {
    const played = play(content, journey, now);
    const id = newId();
    await trx
      .insertInto('enrollments')
      .values({
        id,
        userId: find(content.users, journey.user),
        courseId: find(content.courses, journey.course),
        createdAt: played.enrolledAt,
        lastActivityAt: played.lastActivityAt,
      })
      .execute();
    await trx
      .insertInto('videoProgress')
      .values(
        [...played.progress].map(([videoId, state]) => ({
          id: newId(),
          enrollmentId: id,
          videoId,
          ...state,
        })),
      )
      .execute();
    if (played.attempts.length > 0) {
      await trx
        .insertInto('quizAttempts')
        .values(played.attempts.map((a) => ({ ...a, enrollmentId: id })))
        .execute();
    }
    enrollments.push({ id, lastActivityAt: played.lastActivityAt });
  }
  return enrollments;
}

// Replays the journey through the real progression engine and scoring, so every row follows the app's rules.
function play(content: SeededContent, journey: SeedJourney, now: Date): Played {
  const progress = new Map<string, ProgressState>();
  const attempts: Played['attempts'] = [];
  let at = new Date(0);
  let clientSeq = 0;
  const advance = (seconds: number) => (at = new Date(at.getTime() + seconds * SECOND_MS));

  const watch = (step: Extract<SeedStep, { watch: string }>) => {
    const video = find(content.videos, step.watch);
    const quizGates = video.quizzes.map((q) => ({
      quizId: q.id,
      atSecond: q.atSecond,
      submitted: attempts.some((a) => a.quizId === q.id),
    }));
    const report = (position: number) => {
      const rules = { durationSeconds: video.durationSeconds, quizGates };
      const result = applyReport(
        progress.get(video.id) ?? null,
        { position, clientSeq: ++clientSeq },
        at,
        rules,
      );
      if (result.outcome.kind === 'quiz_not_answered')
        throw new Error(`Seed watches ${step.watch} past a quiz`);
      progress.set(video.id, result.state);
    };
    const until = step.until ?? video.durationSeconds;
    let position = progress.get(video.id)?.lastPosition ?? 0;
    report(position);
    while (position < until) {
      position = Math.min(position + REPORT_EVERY_SECONDS, until);
      advance(REPORT_EVERY_SECONDS);
      report(position);
    }
  };

  const takeQuiz = (step: Extract<SeedStep, { quiz: string }>) => {
    const { id, quiz } = find(content.quizzes, step.quiz);
    const snapshot = buildSnapshot(quiz, answers(quiz, step.wrong ?? 0));
    const startedAt = at;
    advance(QUIZ_SECONDS);
    attempts.push({
      id: newId(),
      quizId: id,
      ...score(snapshot),
      snapshot: JSON.stringify(snapshot),
      startedAt,
      submittedAt: at,
    });
  };

  const sessionStart = (daysAgo: number) =>
    new Date(now.getTime() - daysAgo * DAY_MS - 3 * HOUR_MS);
  const enrolledAt = new Date(sessionStart(journey.sessions[0]?.daysAgo ?? 0).getTime() - HOUR_MS);
  for (const session of journey.sessions) {
    at = sessionStart(session.daysAgo);
    for (const step of session.steps) {
      if ('watch' in step) watch(step);
      else takeQuiz(step);
    }
  }
  return { enrolledAt, lastActivityAt: at, progress, attempts };
}

// The first `wrong` questions get one wrong option, the others exactly the right ones.
function answers(quiz: QuizToScore, wrong: number): Answer[] {
  return quiz.questions.map((q, i) => ({
    questionId: q.id,
    optionIds: (i < wrong
      ? q.options.filter((o) => !o.isCorrect).slice(0, 1)
      : q.options.filter((o) => o.isCorrect)
    ).map((o) => o.id),
  }));
}

function find<T>(map: Map<string, T>, key: string): T {
  const value = map.get(key);
  if (value === undefined) throw new Error(`Unknown seed key ${key}`);
  return value;
}
