import { useMutation } from '@tanstack/react-query';
import { learnerReportProgressMutation } from '@univerwin/contracts/query';
import type { LearnerProgressState } from '@univerwin/contracts/types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { problemCode } from '../../api/problem-messages';
import { toasts } from '../../ui/toast-store';
import { createReportQueue, failureOutcome, type ReportQueue } from './report-queue';

type Handlers = {
  onSaved: (state: LearnerProgressState) => void;
  /** 409 `quiz_not_answered`: the server kept credit up to the quiz and wants it answered. */
  onQuizNotAnswered: (quizId: string) => void;
};

const quizIdOf = (error: unknown): string | null =>
  typeof error === 'object' &&
  error !== null &&
  'quizId' in error &&
  typeof error.quizId === 'string'
    ? error.quizId
    : null;

/** FR-LRN-5: progress reports through the generated mutation, with `keepalive` and the offline queue. */
export function useProgressReporter(videoId: string, handlers: Handlers) {
  const { mutateAsync } = useMutation(learnerReportProgressMutation());
  const [waiting, setWaiting] = useState(false);
  const latest = useRef({ mutateAsync, handlers });
  useEffect(() => {
    latest.current = { mutateAsync, handlers };
  });

  const queue = useRef<ReportQueue | null>(null);

  // Built on first use (an event, never during render); one queue for the player's life.
  const getQueue = useCallback(
    () =>
      (queue.current ??= createReportQueue({
        onWaitingChange: setWaiting,
        send: async (body) => {
          try {
            const state = await latest.current.mutateAsync({
              path: { videoId },
              body,
              keepalive: true,
            });
            latest.current.handlers.onSaved(state);
            return 'sent';
          } catch (error) {
            const quizId = quizIdOf(error);
            if (problemCode(error) === 'quiz_not_answered' && quizId) {
              latest.current.handlers.onQuizNotAnswered(quizId);
            } else if (problemCode(error) === 'video_not_found') {
              toasts.showProblem(error);
            }
            return failureOutcome(error);
          }
        },
      })),
    [videoId],
  );

  useEffect(() => {
    const flush = () => void queue.current?.flush();
    window.addEventListener('online', flush);
    return () => window.removeEventListener('online', flush);
  }, []);

  const report = useCallback((position: number) => void getQueue().push(position), [getQueue]);
  return { report, waiting };
}
