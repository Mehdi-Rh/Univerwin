// Quiz scoring (D-06) and the attempt snapshot (06a, R-DB-08). Pure: the caller loads live rows and saves.

export interface QuizToScore {
  title: string;
  passScore: number;
  required: boolean;
  questions: readonly {
    id: string;
    prompt: string;
    options: readonly { id: string; label: string; isCorrect: boolean }[];
  }[];
}

export interface Answer {
  questionId: string;
  optionIds: readonly string[];
}

export interface AttemptSnapshot {
  quizTitle: string;
  passScore: number;
  required: boolean;
  questions: SnapshotQuestion[];
}

export interface SnapshotQuestion {
  questionId: string;
  prompt: string;
  options: { optionId: string; label: string; isCorrect: boolean }[];
  selectedOptionIds: string[];
  correct: boolean;
}

export interface QuestionResult {
  questionId: string;
  correct: boolean;
}

export interface ScoredAttempt {
  score: number;
  passed: boolean;
}

/** The quiz as the learner saw it, with what they picked and right/wrong per question. */
export function buildSnapshot(quiz: QuizToScore, answers: readonly Answer[]): AttemptSnapshot {
  return {
    quizTitle: quiz.title,
    passScore: quiz.passScore,
    required: quiz.required,
    questions: quiz.questions.map((question) => {
      const selected = new Set(
        answers.find((answer) => answer.questionId === question.id)?.optionIds,
      );
      const correctIds = question.options.filter((o) => o.isCorrect).map((o) => o.id);
      return {
        questionId: question.id,
        prompt: question.prompt,
        options: question.options.map((o) => ({
          optionId: o.id,
          label: o.label,
          isCorrect: o.isCorrect,
        })),
        selectedOptionIds: [...selected],
        // All-or-nothing: exactly the set of correct options, nothing missing, nothing extra.
        correct: selected.size === correctIds.length && correctIds.every((id) => selected.has(id)),
      };
    }),
  };
}

/** Score = correct questions / questions × 100, rounded to the integer the DB stores; passed compares that integer. */
export function score(snapshot: AttemptSnapshot): ScoredAttempt {
  const total = snapshot.questions.length;
  const correct = snapshot.questions.filter((q) => q.correct).length;
  const value = total === 0 ? 0 : Math.round((correct * 100) / total);
  return { score: value, passed: value >= snapshot.passScore };
}

/** R-AU-05: what a learner may see of an attempt, right/wrong per question only. */
export function toLearnerResult(snapshot: AttemptSnapshot): QuestionResult[] {
  return snapshot.questions.map((q) => ({ questionId: q.questionId, correct: q.correct }));
}

/** A-24: best score = highest; passed = any attempt passed. `bestScore` is null before any attempt. */
export function best(attempts: readonly ScoredAttempt[]): {
  bestScore: number | null;
  passed: boolean;
} {
  if (attempts.length === 0) return { bestScore: null, passed: false };
  return {
    bestScore: Math.max(...attempts.map((a) => a.score)),
    passed: attempts.some((a) => a.passed),
  };
}
