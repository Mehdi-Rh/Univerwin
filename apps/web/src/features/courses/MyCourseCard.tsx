import type { LearnerMyCourse } from '@univerwin/contracts/types';
import { Award, CircleHelp, CirclePlay, Loader } from 'lucide-react';
import { Link } from 'react-router';
import { buttonClass } from '../../ui/Button';
import { CardCover } from '../../ui/Card';
import { StatusPill } from '../../ui/StatusPill';
import { formatDuration, coverGradient } from './course-format';
import { actionLabel, certificateState, formatDay, nextStepText, resumeText } from './my-courses';
import { nextActionPath, remainingText } from './next-action';

function ProgressLine({ percent }: { percent: number }) {
  return (
    <div className="flex items-center gap-4">
      <div
        role="progressbar"
        aria-label={`Progression ${percent} %`}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200"
      >
        <div
          className={`h-full rounded-full ${percent === 100 ? 'bg-emerald-600' : 'bg-indigo-600'}`}
          style={{ inlineSize: `${percent}%` }}
        />
      </div>
      <span className="text-[13px] font-medium tabular-nums">{percent} %</span>
    </div>
  );
}

const meta = (course: LearnerMyCourse) =>
  `${course.chapterCount} ${course.chapterCount === 1 ? 'chapitre' : 'chapitres'} · ${formatDuration(course.totalDurationSeconds)}`;

function Footer({ course }: { course: LearnerMyCourse }) {
  if (!course.completed) {
    const { nextAction } = course;
    return (
      <>
        {nextAction && (
          <p className="flex items-start gap-1.5 text-[13px] leading-[18px] text-slate-600">
            <CircleHelp aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-indigo-600" />
            <span>
              <b className="font-medium text-slate-900">Prochaine étape :</b>{' '}
              {nextStepText(nextAction)}
            </span>
          </p>
        )}
        <div className="mt-auto pt-1">
          <Link
            to={nextAction ? nextActionPath(course.id, nextAction) : `/courses/${course.id}`}
            className={buttonClass('primary', 'w-full')}
          >
            {actionLabel(nextAction)}
            <span className="sr-only"> : {course.title}</span>
          </Link>
        </div>
      </>
    );
  }
  return (
    <>
      <p className="text-[13px] leading-[18px] font-medium text-emerald-700">
        Terminée le {formatDay(course.lastActivityAt)}
      </p>
      <div className="mt-auto pt-1">
        {certificateState(course) === 'ready' ? (
          <Link
            to={`/certificates/${course.certificateCode}`}
            className={buttonClass('secondary', 'w-full')}
          >
            <Award aria-hidden="true" className="size-5" />
            Voir mon certificat
            <span className="sr-only"> : {course.title}</span>
          </Link>
        ) : (
          <div
            role="status"
            className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-slate-100 px-4 text-sm font-medium text-slate-600"
          >
            <Loader aria-hidden="true" className="size-4 motion-safe:animate-spin" />
            Certificat en préparation…
          </div>
        )}
      </div>
    </>
  );
}

/** Card of En cours / Terminées (board 2): title link opens the course page. */
export function MyCourseCard({ course }: { course: LearnerMyCourse }) {
  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
      <CardCover
        src={course.coverUrl}
        title={course.title}
        gradient={coverGradient(course.id)}
        className="h-28"
      />
      <div className="flex flex-1 flex-col gap-2.5 px-5 pt-4 pb-5">
        {course.completed ? (
          <StatusPill kind="ready" label="Terminée" />
        ) : (
          <StatusPill kind="inProgress" />
        )}
        <h3 className="text-lg leading-[26px] font-semibold">
          <Link
            to={`/courses/${course.id}`}
            className="text-slate-900 no-underline hover:underline"
          >
            {course.title}
          </Link>
        </h3>
        <div className="flex justify-between text-[13px] leading-[18px] font-medium text-slate-500">
          <span>{meta(course)}</span>
          <span className="tabular-nums text-slate-900">{course.progressPercent} %</span>
        </div>
        <div
          role="progressbar"
          aria-label={`Progression ${course.progressPercent} %`}
          aria-valuenow={course.progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2 overflow-hidden rounded-full bg-slate-200"
        >
          <div
            className={`h-full rounded-full ${course.completed ? 'bg-emerald-600' : 'bg-indigo-600'}`}
            style={{ inlineSize: `${course.progressPercent}%` }}
          />
        </div>
        <Footer course={course} />
      </div>
    </article>
  );
}

/** "Reprendre" card: the most recently active course that is not finished. */
export function ResumeCard({ course }: { course: LearnerMyCourse }) {
  const { nextAction } = course;
  const left = remainingText(course);
  const where = resumeText(nextAction);
  return (
    <section
      aria-labelledby="resume-title"
      className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card md:flex-row"
    >
      <div className="md:w-80 md:flex-none">
        <CardCover
          src={course.coverUrl}
          title={course.title}
          gradient={coverGradient(course.id)}
          className="h-32 md:h-50"
        />
      </div>
      <div className="flex flex-1 flex-col justify-center gap-2.5 px-5 py-5 md:px-7 md:py-6">
        <p className="text-xs leading-4 font-semibold tracking-[0.06em] text-indigo-600">
          REPRENDRE
        </p>
        <h2 id="resume-title" className="text-lg leading-[26px] font-semibold">
          {course.title}
        </h2>
        {where && <p className="text-[15px] leading-6 text-slate-600">{where}</p>}
        <ProgressLine percent={course.progressPercent} />
        <div className="mt-1 flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-4">
          <span className="text-[13px] text-slate-500">
            {left && `Il vous reste ${left} avant le certificat.`}
          </span>
          <Link
            to={nextAction ? nextActionPath(course.id, nextAction) : `/courses/${course.id}`}
            className={buttonClass('primary')}
          >
            <CirclePlay aria-hidden="true" className="size-5" />
            {nextAction?.kind === 'quiz' ? 'Faire le quiz' : 'Reprendre'}
            <span className="sr-only"> : {course.title}</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
