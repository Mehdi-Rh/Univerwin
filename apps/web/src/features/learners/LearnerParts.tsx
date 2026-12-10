import type { AdminCourse } from '@univerwin/contracts/types';
import { ChevronRight } from 'lucide-react';
import { useId, useState } from 'react';
import { cx } from '../../ui/cx';
import { StatusPill } from '../../ui/StatusPill';
import {
  answerText,
  formatDateTime,
  groupSubtitle,
  takenText,
  type AttemptGroup,
  type NumberedAttempt,
} from './learners-logic';

/** Board 13 bar: the bar and its percent on one line (the label is for screen readers). */
export function InlineBar({ value, label }: { value: number; label: string }) {
  const percent = Math.min(100, Math.max(0, Math.round(value)));
  return (
    <div className="flex items-center gap-2">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 w-24 shrink-0 overflow-hidden rounded-full bg-slate-200"
      >
        <div
          className={cx(
            'h-full rounded-full',
            percent === 100 ? 'bg-emerald-600' : 'bg-indigo-600',
          )}
          style={{ inlineSize: `${percent}%` }}
        />
      </div>
      <span className="text-sm tabular-nums">{percent} %</span>
    </div>
  );
}

function AttemptRow({ attempt }: { attempt: NumberedAttempt }) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  return (
    <div className="border-t border-slate-200 first:border-t-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen(!open)}
        className="flex min-h-12 w-full flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 text-start text-sm hover:bg-slate-50"
      >
        <ChevronRight
          aria-hidden="true"
          className={cx(
            'size-4 shrink-0 text-slate-500 transition-transform rtl:rotate-180',
            open && 'rotate-90 rtl:rotate-90',
          )}
        />
        <span className="font-medium">Tentative {attempt.number}</span>
        <span className="text-slate-600">{formatDateTime(attempt.submittedAt)}</span>
        <span className="font-semibold tabular-nums">{attempt.score} %</span>
        <span
          className={cx(
            'inline-flex items-center rounded-full px-2.5 py-0.5 text-[13px] font-medium',
            attempt.passed ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700',
          )}
        >
          {attempt.passed ? 'Réussi' : 'Échoué'}
        </span>
        <span className="text-slate-600">{takenText(attempt.startedAt, attempt.submittedAt)}</span>
        {attempt.best && (
          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[13px] font-medium text-indigo-800">
            Meilleure
          </span>
        )}
      </button>
      {open && (
        <ul id={panel} className="flex flex-col gap-2 bg-slate-50 px-4 py-3 ps-11">
          {attempt.questions.map((question) => (
            <li
              key={question.questionId}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm"
            >
              <span className="min-w-0 flex-1 basis-60 break-words">{question.prompt}</span>
              <span className="text-slate-600">{answerText(question)}</span>
              <StatusPill kind={question.correct ? 'correct' : 'wrong'} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function AttemptGroupCard({
  group,
  course,
}: {
  group: AttemptGroup;
  course: AdminCourse | undefined;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
        <b className="text-sm">{group.title}</b>
        <span className="text-[13px] text-slate-600">{groupSubtitle(group, course)}</span>
      </div>
      {group.attempts.map((attempt) => (
        <AttemptRow key={attempt.attemptId} attempt={attempt} />
      ))}
    </div>
  );
}
