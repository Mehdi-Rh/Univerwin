import type { LearnerCourseOutline } from '@univerwin/contracts/types';
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { cx } from '../../ui/cx';
import { formatClock } from '../courses/next-action';
import { quizLook, videoLook, type Look } from '../courses/Outline';
import { chapterItems, quizBadge, quizNote, quizState, videoState } from '../courses/outline-state';
import { currentVideoNote, lessonQuizTitle } from './lesson-state';

type RowProps = {
  look: Look;
  title: string;
  note: string | null;
  trailing: string;
  to: string | null;
  indent?: boolean;
  current?: boolean;
};

function Row({ look, title, note, trailing, to, indent, current }: RowProps) {
  const Icon = look.icon;
  const className = cx(
    'flex min-h-12 items-center gap-2.5 rounded-lg px-3 py-1.5 text-slate-900 no-underline',
    indent && 'ps-10',
    current ? 'bg-indigo-50' : to && 'hover:bg-slate-50',
  );
  const body = (
    <>
      <span role="img" aria-label={look.label} className={cx('inline-flex', look.tone)}>
        <Icon aria-hidden="true" className="size-4.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cx('block text-sm leading-5', current && 'font-semibold')}>{title}</span>
        {note && <span className="block text-xs leading-4 text-slate-600">{note}</span>}
      </span>
      <span className="text-xs font-medium whitespace-nowrap text-slate-500 tabular-nums">
        {trailing}
      </span>
    </>
  );
  return (
    <li>
      {to ? (
        <Link to={to} aria-current={current ? 'page' : undefined} className={className}>
          {body}
        </Link>
      ) : (
        <div className={className}>{body}</div>
      )}
    </li>
  );
}

/** Course plan beside the player (board 5); under it and collapsible on mobile (board 6). */
export function LessonOutline({
  course,
  videoId,
}: {
  course: LearnerCourseOutline;
  videoId: string;
}) {
  const [open, setOpen] = useState(true);
  const base = `/courses/${course.id}`;
  return (
    <aside
      aria-label="Programme"
      className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card lg:w-84 lg:flex-none"
    >
      <div className="border-b border-slate-200 p-4">
        <Link to={base} className="block text-[15px] font-semibold text-slate-900 no-underline">
          {course.title}
        </Link>
        <div className="mt-2 flex items-center gap-2.5">
          <div
            role="progressbar"
            aria-label={`Progression ${course.progressPercent} %`}
            aria-valuenow={course.progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200"
          >
            <div
              className="h-full rounded-full bg-indigo-600"
              style={{ inlineSize: `${course.progressPercent}%` }}
            />
          </div>
          <span className="text-xs font-medium tabular-nums">
            <span className="lg:hidden">Formation </span>
            {course.progressPercent} %
          </span>
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="lesson-outline"
          onClick={() => setOpen(!open)}
          className="mt-3 flex min-h-11 w-full items-center justify-between rounded-lg text-sm font-semibold lg:hidden"
        >
          Programme
          <ChevronDown
            aria-hidden="true"
            className={cx('size-5 motion-safe:transition-transform', open && 'rotate-180')}
          />
        </button>
      </div>
      <div id="lesson-outline" className={cx('p-2', !open && 'max-lg:hidden')}>
        {course.chapters.map((chapter, index) => (
          <section key={chapter.id} aria-labelledby={`lesson-chapter-${chapter.id}`}>
            <h2
              id={`lesson-chapter-${chapter.id}`}
              className="mx-2 mt-3.5 mb-1.5 text-xs font-semibold tracking-[.06em] text-slate-500 uppercase first:mt-1.5"
            >
              Chapitre {index + 1} · {chapter.title}
            </h2>
            <ul className="flex flex-col gap-0.5">
              {chapterItems(chapter).map((item) => {
                if (item.kind === 'video') {
                  const current = item.video.id === videoId;
                  return (
                    <Row
                      key={item.video.id}
                      look={videoLook[videoState(item.video, videoId)]}
                      title={item.video.title}
                      note={current ? currentVideoNote(item.video) : null}
                      trailing={formatClock(item.video.durationSeconds)}
                      to={`${base}/videos/${item.video.id}`}
                      current={current}
                    />
                  );
                }
                const state = quizState(item.quiz);
                return (
                  <Row
                    key={item.quiz.id}
                    look={quizLook[state]}
                    title={lessonQuizTitle(item.quiz)}
                    note={quizNote(item.quiz, item.video, chapter)}
                    trailing={quizBadge(item.quiz)}
                    to={state === 'locked' ? null : `${base}/quizzes/${item.quiz.id}`}
                    indent={item.quiz.placement === 'in_video'}
                  />
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </aside>
  );
}
