import type { ErrorCode } from '../../shared/errors/app-error.js';
import { isEnrolled, isVisible, type CourseState } from '../learning/policies.js';
import type { Answer } from './scoring.js';

// R-AU-04: the quiz data rules (visible, enrolled, locked, answers), pure so they are tested alone.

const DAY_MS = 24 * 60 * 60 * 1000;

// 06b: a quiz whose course the learner can't see answers 404 (never reveal a draft); visible but not enrolled → 403.
export function quizRefusal(
  course: CourseState | undefined,
  enrollment: { id: string } | null | undefined,
): Extract<ErrorCode, 'quiz_not_found' | 'not_enrolled'> | null {
  if (!course || !isVisible(course, enrollment)) return 'quiz_not_found';
  return isEnrolled(enrollment) ? null : 'not_enrolled';
}

// D-05, L4: the end-of-chapter quiz opens once every ready video of its chapter is completed.
export function isQuizLocked(placement: string, videosCompleted: readonly boolean[]): boolean {
  return placement === 'chapter_end' && videosCompleted.some((completed) => !completed);
}

// 06b deep review #2: one answer per live question, each with options of that question only.
export function answersMatch(
  questions: readonly { id: string; options: readonly { id: string }[] }[],
  answers: readonly Answer[],
): boolean {
  if (answers.length !== questions.length) return false;
  const answered = new Set(answers.map((answer) => answer.questionId));
  if (answered.size !== answers.length) return false;
  return answers.every((answer) => {
    const question = questions.find((q) => q.id === answer.questionId);
    return (
      question !== undefined &&
      answer.optionIds.every((id) => question.options.some((option) => option.id === id))
    );
  });
}

// 06a: `startedAt` is a client hint for the audit trail, kept within [submittedAt − 24 h, submittedAt].
export function clampStartedAt(startedAt: Date, submittedAt: Date): Date {
  const earliest = submittedAt.getTime() - DAY_MS;
  return new Date(Math.min(Math.max(startedAt.getTime(), earliest), submittedAt.getTime()));
}
