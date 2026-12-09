import type {
  LearnerOutlineChapter,
  LearnerOutlineQuiz,
  LearnerOutlineVideo,
} from '@univerwin/contracts/types';
import { Circle, CircleCheck, CircleHelp, CirclePlay, Lock, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cx } from '../../ui/cx';
import {
  chapterItems,
  chapterSummary,
  quizBadge,
  quizLabel,
  quizNote,
  quizState,
  seenPercent,
  videoState,
  type QuizState,
  type VideoState,
} from './outline-state';
import { formatClock } from './next-action';

export type Look = { icon: LucideIcon; label: string; tone: string };

export const videoLook: Record<VideoState, Look> = {
  done: { icon: CircleCheck, label: 'Terminée', tone: 'text-emerald-600' },
  current: { icon: CirclePlay, label: 'En cours', tone: 'text-indigo-600' },
  started: { icon: CirclePlay, label: 'En cours', tone: 'text-slate-600' },
  new: { icon: Circle, label: 'Non commencée', tone: 'text-slate-500' },
};

export const quizLook: Record<QuizState, Look> = {
  passed: { icon: CircleCheck, label: 'Quiz réussi', tone: 'text-emerald-600' },
  locked: { icon: Lock, label: 'Verrouillé', tone: 'text-slate-500' },
  retry: { icon: CircleHelp, label: 'Quiz à repasser', tone: 'text-slate-600' },
  todo: { icon: CircleHelp, label: 'Quiz', tone: 'text-slate-600' },
};

type RowProps = {
  look: Look;
  title: string;
  note: string | null;
  trailing: string;
  indent?: boolean;
  current?: boolean;
  to: string | null;
};

function Row({ look, title, note, trailing, indent, current, to }: RowProps) {
  const Icon = look.icon;
  const className = cx(
    'flex min-h-13 items-center gap-3 rounded-lg px-4 py-2 text-slate-900 no-underline',
    indent && 'ps-11',
    current && 'bg-indigo-50',
    to && 'hover:bg-slate-50',
    to && current && 'hover:bg-indigo-50',
  );
  const body = (
    <>
      <span role="img" aria-label={look.label} className={cx('inline-flex', look.tone)}>
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cx('block text-[15px] leading-[22px]', current && 'font-semibold')}>
          {title}
        </span>
        {note && <span className="block text-[13px] leading-[18px] text-slate-600">{note}</span>}
      </span>
      <span className="text-[13px] font-medium whitespace-nowrap text-slate-500 tabular-nums">
        {trailing}
      </span>
    </>
  );
  return (
    <li>
      {to ? (
        <Link to={to} aria-current={current ? 'step' : undefined} className={className}>
          {body}
        </Link>
      ) : (
        <div className={className}>{body}</div>
      )}
    </li>
  );
}

function VideoRow({
  video,
  courseId,
  enrolled,
  currentVideoId,
}: {
  video: LearnerOutlineVideo;
  courseId: string;
  enrolled: boolean;
  currentVideoId: string | null;
}) {
  const state = videoState(video, currentVideoId);
  const note =
    state === 'current' || state === 'started'
      ? `${state === 'current' ? 'En cours · ' : ''}${seenPercent(video)} % vu`
      : null;
  return (
    <Row
      look={videoLook[state]}
      title={video.title}
      note={note}
      trailing={formatClock(video.durationSeconds)}
      current={state === 'current'}
      to={enrolled ? `/courses/${courseId}/videos/${video.id}` : null}
    />
  );
}

function QuizRow({
  quiz,
  video,
  chapter,
  courseId,
  enrolled,
}: {
  quiz: LearnerOutlineQuiz;
  video: LearnerOutlineVideo | null;
  chapter: LearnerOutlineChapter;
  courseId: string;
  enrolled: boolean;
}) {
  const state = quizState(quiz);
  return (
    <Row
      look={quizLook[state]}
      title={quizLabel(quiz)}
      note={quizNote(quiz, video, chapter)}
      trailing={quizBadge(quiz)}
      indent={quiz.placement === 'in_video'}
      to={enrolled && state !== 'locked' ? `/courses/${courseId}/quizzes/${quiz.id}` : null}
    />
  );
}

/** Course outline (board 4): chapters with the state of every video and quiz (L3, L4). */
export function Outline({
  chapters,
  courseId,
  enrolled,
  currentVideoId,
  aside,
}: {
  chapters: LearnerOutlineChapter[];
  courseId: string;
  enrolled: boolean;
  currentVideoId: string | null;
  aside?: ReactNode;
}) {
  return (
    <>
      <div className="flex flex-col gap-1 md:flex-row md:items-baseline md:justify-between">
        <h2 className="text-lg leading-[26px] font-semibold">Programme</h2>
        {aside && <span className="text-[13px] text-slate-500">{aside}</span>}
      </div>
      {chapters.map((chapter, index) => (
        <section
          key={chapter.id}
          aria-labelledby={`chapter-${chapter.id}`}
          className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <h3 id={`chapter-${chapter.id}`} className="text-lg leading-[26px] font-semibold">
              Chapitre {index + 1} · {chapter.title}
            </h3>
            <span className="text-[13px] font-medium whitespace-nowrap text-slate-500">
              {chapterSummary(chapter)}
            </span>
          </div>
          <ul className="flex flex-col gap-0.5 p-2">
            {chapterItems(chapter).map((item) =>
              item.kind === 'video' ? (
                <VideoRow
                  key={item.video.id}
                  video={item.video}
                  courseId={courseId}
                  enrolled={enrolled}
                  currentVideoId={currentVideoId}
                />
              ) : (
                <QuizRow
                  key={item.quiz.id}
                  quiz={item.quiz}
                  video={item.video}
                  chapter={chapter}
                  courseId={courseId}
                  enrolled={enrolled}
                />
              ),
            )}
          </ul>
        </section>
      ))}
    </>
  );
}
