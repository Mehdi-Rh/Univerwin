import { useQuery } from '@tanstack/react-query';
import { learnerGetQuizOptions } from '@univerwin/contracts/query';
import type { LearnerOutlineChapter, LearnerQuiz } from '@univerwin/contracts/types';
import { ArrowRight, Lock, RotateCcw } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { problemCode } from '../../api/problem-messages';
import { Button, buttonClass } from '../../ui/Button';
import { ErrorState, Loading, Skeleton } from '../../ui/States';
import { lockReason } from '../courses/outline-state';
import { QuizQuestions, QuizResult, QuizSubmit } from './QuizParts';
import { quizEyebrow } from './quiz-rules';
import { useQuizAttempt } from './use-quiz-attempt';

type Next = { label: string; to: string };

const cardClass =
  'flex flex-col gap-5 rounded-xl border border-slate-200 bg-white p-7 shadow-card max-md:gap-4 max-md:p-4';

function Eyebrow({ text }: { text: string }) {
  return <p className="text-xs font-semibold tracking-[.06em] text-indigo-600 uppercase">{text}</p>;
}

/** L4: why the quiz is closed and the video that opens it. */
function LockedQuiz({ chapter, courseId }: { chapter: LearnerOutlineChapter; courseId: string }) {
  const video = chapter.videos.find((item) => !item.completed);
  return (
    <section aria-labelledby="chapter-quiz-title" className={cardClass}>
      <div>
        <Eyebrow text="Quiz de fin de chapitre" />
        <h2 id="chapter-quiz-title" className="mt-1 text-lg leading-[26px] font-semibold">
          {chapter.title}
        </h2>
      </div>
      <div className="flex items-start gap-3 rounded-lg bg-slate-50 p-4 text-slate-700">
        <Lock aria-hidden="true" className="size-5 shrink-0 text-slate-500" />
        <p className="text-[15px]">
          <b className="block font-semibold text-slate-900">Quiz verrouillé</b>
          {lockReason(chapter)}
        </p>
      </div>
      {video && (
        <Link
          to={`/courses/${courseId}/videos/${video.id}`}
          className={buttonClass('primary', 'self-end max-md:self-stretch')}
        >
          Reprendre « {video.title} »
          <ArrowRight aria-hidden="true" className="size-4.5 rtl:rotate-180" />
        </Link>
      )}
    </section>
  );
}

function QuizCard({
  quiz,
  chapter,
  courseId,
  next,
}: {
  quiz: LearnerQuiz;
  chapter: LearnerOutlineChapter;
  courseId: string;
  next: Next;
}) {
  const attempt = useQuizAttempt(quiz, courseId, () => undefined);
  const resultHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (attempt.result) resultHeading.current?.focus();
  }, [attempt.result]);

  return (
    <section aria-labelledby="chapter-quiz-title" className={cardClass}>
      <div>
        <Eyebrow text={quizEyebrow(quiz)} />
        <h2 id="chapter-quiz-title" className="mt-1 text-lg leading-[26px] font-semibold">
          {chapter.title}
        </h2>
      </div>
      {attempt.result ? (
        <QuizResult quiz={quiz} result={attempt.result} boxed headingRef={resultHeading}>
          <div className="flex justify-end gap-2 max-md:flex-col">
            {!attempt.result.passed && (
              <Button variant="secondary" onClick={attempt.retake}>
                <RotateCcw aria-hidden="true" className="size-4.5" />
                Réessayer
              </Button>
            )}
            <Link to={next.to} className={buttonClass('primary')}>
              {next.label}
              <ArrowRight aria-hidden="true" className="size-4.5 rtl:rotate-180" />
            </Link>
          </div>
          <p className="text-xs text-slate-500">
            On montre juste ou faux par question, sans révéler la bonne réponse.
          </p>
        </QuizResult>
      ) : (
        <form
          noValidate
          aria-labelledby="chapter-quiz-title"
          onSubmit={(event) => {
            event.preventDefault();
            attempt.submit();
          }}
          className="flex flex-col gap-5"
        >
          <QuizQuestions
            quiz={quiz}
            answers={attempt.answers}
            onToggle={attempt.toggle}
            promptIsHeading={false}
          />
          <QuizSubmit label="Valider le quiz" blocker={attempt.blocker} sending={attempt.sending} />
        </form>
      )}
    </section>
  );
}

type Props = {
  quizId: string;
  courseId: string;
  chapter: LearnerOutlineChapter;
  locked: boolean;
  next: Next;
};

/** FR-LRN-8: the end-of-chapter quiz in place of the player (board 5), locked until the chapter is watched. */
export function ChapterQuiz({ quizId, courseId, chapter, locked, next }: Props) {
  const quiz = useQuery({ ...learnerGetQuizOptions({ path: { quizId } }), enabled: !locked });

  if (locked || problemCode(quiz.error) === 'quiz_locked') {
    return <LockedQuiz chapter={chapter} courseId={courseId} />;
  }
  if (quiz.isPending) {
    return (
      <Loading className={cardClass}>
        <Skeleton className="h-4 w-2/5" />
        <Skeleton className="h-6 w-3/5" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
      </Loading>
    );
  }
  if (!quiz.data) return <ErrorState error={quiz.error} onRetry={() => void quiz.refetch()} />;
  return <QuizCard quiz={quiz.data} chapter={chapter} courseId={courseId} next={next} />;
}
