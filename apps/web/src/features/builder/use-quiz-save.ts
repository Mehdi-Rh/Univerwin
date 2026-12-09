import { useMutation } from '@tanstack/react-query';
import {
  adminCreateQuestionMutation,
  adminCreateQuizMutation,
  adminDeleteQuestionMutation,
  adminReorderQuestionsMutation,
  adminUpdateQuestionMutation,
  adminUpdateQuizMutation,
} from '@univerwin/contracts/query';
import type { AdminQuestion, AdminQuiz } from '@univerwin/contracts/types';
import { useState } from 'react';
import { applyStep, saveSteps, withQuestionId, type QuizDraft, type SaveStep } from './quiz-form';

export type SaveOutcome =
  | { ok: true }
  | { ok: false; error: unknown; step: SaveStep; saved: AdminQuiz | null; draft: QuizDraft };

/** Runs the save steps one by one; on failure says what is already saved, so a retry goes on from there. */
export function useQuizSave(chapterId: string) {
  const [pending, setPending] = useState(false);
  const createQuiz = useMutation(adminCreateQuizMutation());
  const updateQuiz = useMutation(adminUpdateQuizMutation());
  const createQuestion = useMutation(adminCreateQuestionMutation());
  const updateQuestion = useMutation(adminUpdateQuestionMutation());
  const deleteQuestion = useMutation(adminDeleteQuestionMutation());
  const reorder = useMutation(adminReorderQuestionsMutation());

  const run = async (
    step: SaveStep,
    quizId: string,
    draft: QuizDraft,
  ): Promise<AdminQuiz | AdminQuestion | undefined> => {
    switch (step.kind) {
      case 'createQuiz':
        return createQuiz.mutateAsync({ path: { chapterId }, body: step.body });
      case 'updateQuiz':
        return updateQuiz.mutateAsync({ path: { quizId }, body: step.body });
      case 'deleteQuestion':
        await deleteQuestion.mutateAsync({ path: { questionId: step.questionId } });
        return undefined;
      case 'updateQuestion':
        return updateQuestion.mutateAsync({
          path: { questionId: step.questionId },
          body: step.body,
        });
      case 'createQuestion':
        return createQuestion.mutateAsync({ path: { quizId }, body: step.body });
      case 'reorder': {
        const questionIds = step.keys.map(
          (key) => draft.questions.find((q) => q.key === key)?.id ?? key,
        );
        await reorder.mutateAsync({ path: { quizId }, body: { questionIds } });
        return undefined;
      }
    }
  };

  const save = async (start: AdminQuiz | null, startDraft: QuizDraft): Promise<SaveOutcome> => {
    setPending(true);
    let saved = start;
    let draft = startDraft;
    try {
      for (const step of saveSteps(saved, draft)) {
        try {
          const result = await run(step, saved?.id ?? '', draft);
          saved = applyStep(saved, step, result);
          if (step.kind === 'createQuestion' && result) {
            draft = withQuestionId(draft, step.key, result.id);
          }
        } catch (error) {
          return { ok: false, error, step, saved, draft };
        }
      }
      return { ok: true };
    } finally {
      setPending(false);
    }
  };

  return { save, pending };
}
