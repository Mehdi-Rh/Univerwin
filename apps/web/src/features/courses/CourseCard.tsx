import type { LearnerCatalogueCourse } from '@univerwin/contracts/types';
import { Link } from 'react-router';
import { buttonClass } from '../../ui/Button';
import { CardCover } from '../../ui/Card';
import { StatusPill } from '../../ui/StatusPill';
import { cardState, courseMeta, coverGradient } from './course-format';

/** Catalogue card (board 3): the title link covers the whole card, so a click anywhere opens the course page. */
export function CourseCard({ course }: { course: LearnerCatalogueCourse }) {
  const { badge, progress, action } = cardState(course);
  const path = `/courses/${course.id}`;
  return (
    <article className="relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus">
      <CardCover
        src={course.coverUrl}
        title={course.title}
        gradient={coverGradient(course.id)}
        className="h-28"
      />
      <div className="flex flex-1 flex-col gap-2.5 px-5 pt-4 pb-5">
        <div className="flex min-h-5.5">
          {badge && (
            <StatusPill kind={badge === 'Terminée' ? 'ready' : 'inProgress'} label={badge} />
          )}
        </div>
        <h3 className="text-lg leading-[26px] font-semibold">
          <Link to={path} className="text-slate-900 no-underline after:absolute after:inset-0">
            {course.title}
          </Link>
        </h3>
        <p className="line-clamp-2 text-sm text-slate-600">{course.description}</p>
        <p className="text-[13px] font-medium text-slate-500">{courseMeta(course)}</p>
        {progress !== null && (
          <div className="flex items-center gap-3">
            <div
              role="progressbar"
              aria-label={`Progression ${progress} %`}
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200"
            >
              <div
                className={`h-full rounded-full ${progress === 100 ? 'bg-emerald-600' : 'bg-indigo-600'}`}
                style={{ inlineSize: `${progress}%` }}
              />
            </div>
            <span className="text-[13px] font-medium tabular-nums">{progress} %</span>
          </div>
        )}
        <div className="mt-auto pt-1">
          <span
            aria-hidden="true"
            className={buttonClass(
              progress === null || progress >= 100 ? 'secondary' : 'primary',
              'w-full',
            )}
          >
            {action}
          </span>
        </div>
      </div>
    </article>
  );
}
