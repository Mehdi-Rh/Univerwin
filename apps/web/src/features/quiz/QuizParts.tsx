import type { LearnerAttemptResult, LearnerQuiz } from '@univerwin/contracts/types';
import { CircleCheck, CircleX } from 'lucide-react';
import type { ReactNode, Ref } from 'react';
import { Button } from '../../ui/Button';
import { cx } from '../../ui/cx';
import { questionResults, resultHeadline, type Answers } from './quiz-rules';

type QuestionsProps = {
  quiz: LearnerQuiz;
  answers: Answers;
  onToggle: (questionId: string, optionId: string) => void;
  /** The prompt of a one-question quiz is already the heading (board 5). */
  promptIsHeading: boolean;
};

/** Checkboxes for every question; the same hint everywhere so the count of right answers never shows (L12, A-09). */
export function QuizQuestions({ quiz, answers, onToggle, promptIsHeading }: QuestionsProps) {
  return quiz.questions.map((question, index) => (
    <fieldset key={question.id} className="flex flex-col gap-2">
      <legend className={cx('mb-1 text-[15px] font-semibold', promptIsHeading && 'sr-only')}>
        {quiz.questions.length > 1 ? `${index + 1}. ${question.prompt}` : question.prompt}
      </legend>
      <p className="text-[13px] text-slate-500">Une ou plusieurs réponses possibles</p>
      {question.options.map((option) => (
        <label
          key={option.id}
          className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border-strong bg-white px-3.75 text-[15px] has-checked:border-2 has-checked:border-indigo-600 has-checked:bg-indigo-50 has-checked:px-3.5 max-md:min-h-13"
        >
          <input
            type="checkbox"
            checked={answers[question.id]?.includes(option.id) ?? false}
            onChange={() => onToggle(question.id, option.id)}
            className="size-4.5 shrink-0 accent-indigo-600 max-md:size-5"
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  ));
}

type SubmitProps = {
  label: string;
  blocker: string | null;
  sending: boolean;
  className?: string;
};

/** L13: disabled with its reason until every question is answered; "Envoi…" while sending (board 14). Sits inside the quiz `<form>`. */
export function QuizSubmit({ label, blocker, sending, className }: SubmitProps) {
  return (
    <div className={cx('flex items-center justify-end gap-3', className)}>
      {blocker && (
        <span id="quiz-blocker" className="text-[13px] text-slate-500">
          {blocker}
        </span>
      )}
      <Button
        type="submit"
        disabled={blocker !== null}
        aria-describedby={blocker ? 'quiz-blocker' : undefined}
        loading={sending}
        className="max-md:flex-1"
      >
        {sending ? 'Envoi…' : label}
      </Button>
    </div>
  );
}

type ResultProps = {
  quiz: LearnerQuiz;
  result: LearnerAttemptResult;
  boxed: boolean;
  headingRef: Ref<HTMLHeadingElement>;
  children: ReactNode;
};

/** FR-LRN-9 feedback: score, pass/fail, right/wrong per question; the right options never show (A-25). */
export function QuizResult({ quiz, result, boxed, headingRef, children }: ResultProps) {
  const headline = resultHeadline(quiz, result);
  const Icon = headline.passed ? CircleCheck : CircleX;
  return (
    <div aria-live="polite" className="flex flex-col gap-3">
      <div
        className={cx(
          'flex items-start gap-3',
          headline.passed ? 'text-emerald-700' : 'text-rose-700',
          boxed && 'rounded-lg p-4',
          boxed && (headline.passed ? 'bg-emerald-50' : 'bg-rose-50'),
        )}
      >
        <Icon aria-hidden="true" className="size-7 shrink-0" />
        <div>
          <h2 ref={headingRef} tabIndex={-1} className="text-lg font-bold">
            {headline.title}
          </h2>
          <p className={cx('text-sm leading-5', !boxed && 'text-slate-600')}>{headline.detail}</p>
        </div>
      </div>
      <ul>
        {questionResults(quiz, result).map((item) => (
          <li
            key={item.id}
            className="flex items-center justify-between gap-3 border-t border-slate-200 py-2.5 text-[15px] max-md:text-sm"
          >
            <span>{item.text}</span>
            <span
              className={cx(
                'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[13px] font-medium',
                item.correct ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700',
              )}
            >
              {item.correct ? (
                <CircleCheck aria-hidden="true" className="size-3.5" />
              ) : (
                <CircleX aria-hidden="true" className="size-3.5" />
              )}
              {item.correct ? 'Juste' : 'Faux'}
            </span>
          </li>
        ))}
      </ul>
      {children}
    </div>
  );
}
