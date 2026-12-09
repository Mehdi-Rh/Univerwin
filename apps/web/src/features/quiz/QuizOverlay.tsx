import { useQuery } from '@tanstack/react-query';
import { learnerGetQuizOptions } from '@univerwin/contracts/query';
import type { LearnerQuiz } from '@univerwin/contracts/types';
import { CirclePlay, RotateCcw } from 'lucide-react';
import { useEffect, useRef, type KeyboardEvent } from 'react';
import { Button } from '../../ui/Button';
import { ErrorState, Loading, Skeleton } from '../../ui/States';
import { QuizQuestions, QuizResult, QuizSubmit } from './QuizParts';
import { quizEyebrow } from './quiz-rules';
import { useQuizAttempt } from './use-quiz-attempt';

const focusable = 'button:not([disabled]), input:not([disabled]), a[href], [tabindex="0"]';

/** Tab and Shift+Tab stay inside the overlay while it is open (NFR-EDU-6). */
function keepFocusInside(event: KeyboardEvent<HTMLDivElement>) {
  if (event.key !== 'Tab') return;
  const items = [...event.currentTarget.querySelectorAll<HTMLElement>(focusable)];
  const first = items[0];
  const last = items.at(-1);
  if (!first || !last) return;
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

type Props = { quizId: string; courseId: string; onSubmitted: () => void; onContinue: () => void };

function QuizBody({
  quiz,
  courseId,
  onSubmitted,
  onContinue,
}: Omit<Props, 'quizId'> & { quiz: LearnerQuiz }) {
  const attempt = useQuizAttempt(quiz, courseId, onSubmitted);
  const heading = useRef<HTMLHeadingElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const single = quiz.questions.length === 1;

  useEffect(() => {
    (attempt.result ? resultHeading : heading).current?.focus();
  }, [attempt.result]);

  if (attempt.result) {
    return (
      <div className="flex flex-col gap-2.5 max-md:flex-1 max-md:overflow-auto max-md:px-4 max-md:py-5">
        <QuizResult quiz={quiz} result={attempt.result} boxed={false} headingRef={resultHeading}>
          <div className="flex justify-end gap-2 max-md:flex-col">
            {!attempt.result.passed && (
              <Button variant="secondary" onClick={attempt.retake}>
                <RotateCcw aria-hidden="true" className="size-4.5" />
                Réessayer
              </Button>
            )}
            <Button onClick={onContinue}>
              <CirclePlay aria-hidden="true" className="size-4.5" />
              Continuer la vidéo
            </Button>
          </div>
        </QuizResult>
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        attempt.submit();
      }}
      className="flex flex-col gap-2.5 max-md:min-h-0 max-md:flex-1"
    >
      <div className="flex flex-col gap-2.5 max-md:flex-1 max-md:overflow-auto max-md:px-4 max-md:py-5">
        <h2
          ref={heading}
          id="quiz-title"
          tabIndex={-1}
          className="text-lg leading-[26px] font-semibold"
        >
          {single ? quiz.questions[0]?.prompt : quiz.title}
        </h2>
        <QuizQuestions
          quiz={quiz}
          answers={attempt.answers}
          onToggle={attempt.toggle}
          promptIsHeading={single}
        />
      </div>
      <QuizSubmit
        label="Valider"
        blocker={attempt.blocker}
        sending={attempt.sending}
        className="max-md:border-t max-md:border-slate-200 max-md:px-4 max-md:pt-3 max-md:pb-5"
      />
    </form>
  );
}

/** P-08: the in-video quiz over the paused video (board 5); a full-screen sheet on mobile (board 6). */
export function QuizOverlay({ quizId, courseId, onSubmitted, onContinue }: Props) {
  const quiz = useQuery(learnerGetQuizOptions({ path: { quizId } }));

  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-900/72 p-3 max-md:fixed max-md:z-50 max-md:bg-white max-md:p-0">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quiz-eyebrow quiz-title"
        onKeyDown={keepFocusInside}
        className="flex max-h-full w-130 max-w-full flex-col gap-2.5 overflow-auto rounded-xl bg-white px-6 py-5 shadow-pop max-md:size-full max-md:max-w-none max-md:gap-0 max-md:overflow-hidden max-md:rounded-none max-md:p-0 max-md:shadow-none"
      >
        <div className="flex items-center justify-between max-md:border-b max-md:border-slate-200 max-md:py-2 max-md:ps-4 max-md:pe-2">
          <p
            id="quiz-eyebrow"
            className="text-xs font-semibold tracking-[.06em] text-indigo-600 uppercase"
          >
            {quiz.data ? quizEyebrow(quiz.data) : 'Quiz'}
          </p>
          <span className="px-2 text-xs text-slate-500 md:hidden">Vidéo en pause</span>
        </div>
        {quiz.isPending && (
          <Loading className="flex flex-col gap-2.5 max-md:p-4">
            <Skeleton className="h-6 w-4/5" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </Loading>
        )}
        {quiz.isError && (
          <div className="max-md:p-4">
            <ErrorState error={quiz.error} variant="inline" onRetry={() => void quiz.refetch()} />
            <div className="mt-3 flex justify-end">
              <Button variant="secondary" onClick={onContinue}>
                Fermer
              </Button>
            </div>
          </div>
        )}
        {quiz.data && (
          <QuizBody
            quiz={quiz.data}
            courseId={courseId}
            onSubmitted={onSubmitted}
            onContinue={onContinue}
          />
        )}
      </div>
    </div>
  );
}
