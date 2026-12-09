import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  learnerGetCourseQueryKey,
  learnerGetQuizQueryKey,
  learnerSubmitAttemptMutation,
} from '@univerwin/contracts/query';
import type { LearnerAttemptResult, LearnerQuiz } from '@univerwin/contracts/types';
import { useRef, useState } from 'react';
import { problemCode, shouldRetry } from '../../api/problem-messages';
import { toasts } from '../../ui/toast-store';
import {
  submitBlocker,
  submitIntent,
  toAnswers,
  toggleOption,
  type Answers,
  type SubmitIntent,
} from './quiz-rules';

const now = () => new Date().toISOString();

/** 17: `request_in_progress` means the first send is still running; wait and ask again. */
const retrySubmit = (failureCount: number, error: unknown) =>
  problemCode(error) === 'request_in_progress'
    ? failureCount < 5
    : shouldRetry(failureCount, error);

/** Answers, submit (one attempt per click series, FR-LRN-10) and the result of one quiz. */
export function useQuizAttempt(
  quiz: LearnerQuiz,
  courseId: string,
  onSubmitted: (result: LearnerAttemptResult) => void,
) {
  const queryClient = useQueryClient();
  const [answers, setAnswers] = useState<Answers>({});
  const [startedAt, setStartedAt] = useState(now);
  const intent = useRef<SubmitIntent | null>(null);
  // A second click can land before React re-renders the button as busy.
  const sending = useRef(false);

  const submission = useMutation({
    ...learnerSubmitAttemptMutation(),
    retry: retrySubmit,
    retryDelay: 1000,
    onSuccess: (result) => {
      intent.current = null;
      void queryClient.invalidateQueries({
        queryKey: learnerGetCourseQueryKey({ path: { courseId } }),
      });
      onSubmitted(result);
    },
    onError: (error) => {
      const code = problemCode(error);
      if (code === 'idempotency_key_reused') intent.current = null;
      if (code === 'answers_mismatch') {
        setAnswers({});
        void queryClient.invalidateQueries({
          queryKey: learnerGetQuizQueryKey({ path: { quizId: quiz.id } }),
        });
      }
      if (code === 'quiz_locked') {
        void queryClient.invalidateQueries({
          queryKey: learnerGetCourseQueryKey({ path: { courseId } }),
        });
      }
      toasts.showProblem(error);
    },
    onSettled: () => {
      sending.current = false;
    },
  });

  const submit = () => {
    if (sending.current || submitBlocker(quiz.questions, answers)) return;
    sending.current = true;
    const body = toAnswers(quiz.questions, answers);
    intent.current = submitIntent(intent.current, body, () => crypto.randomUUID());
    submission.mutate({
      path: { quizId: quiz.id },
      headers: { 'Idempotency-Key': intent.current.key },
      body: { startedAt, answers: body },
    });
  };

  /** "Réessayer": a fresh attempt with empty answers. */
  const retake = () => {
    submission.reset();
    setAnswers({});
    setStartedAt(now());
  };

  return {
    answers,
    toggle: (questionId: string, optionId: string) =>
      setAnswers((value) => toggleOption(value, questionId, optionId)),
    blocker: submitBlocker(quiz.questions, answers),
    submit,
    sending: submission.isPending,
    result: submission.data ?? null,
    retake,
  };
}
