import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  learnerEnrollMutation,
  learnerGetCourseOptions,
  learnerGetCourseQueryKey,
  learnerListMyCoursesInfiniteQueryKey,
} from '@univerwin/contracts/query';
import type { LearnerCourseOutline } from '@univerwin/contracts/types';
import { ArrowLeft, Award, CircleCheck, CirclePlay, Info, Loader } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { Outline } from '../features/courses/Outline';
import { coverGradient } from '../features/courses/course-format';
import { nextActionLabel, nextActionPath, remainingText } from '../features/courses/next-action';
import {
  firstVideoId,
  heroState,
  outlineStats,
  statsText,
} from '../features/courses/outline-state';
import { Button, buttonClass } from '../ui/Button';
import { CardCover } from '../ui/Card';
import { ErrorState, Loading, Skeleton } from '../ui/States';
import { StatusPill } from '../ui/StatusPill';
import { toasts } from '../ui/toast-store';

const CERTIFICATE_POLL_MS = 4000;

const backLink = (
  <Link
    to="/"
    className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-slate-600 no-underline hover:text-slate-900"
  >
    <ArrowLeft aria-hidden="true" className="size-4" />
    Mes formations
  </Link>
);

function Progress({ percent }: { percent: number }) {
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

function Certificate({ code }: { code: string | null }) {
  return (
    <div className="flex flex-col gap-3.5 rounded-lg bg-emerald-50 px-4 py-3.5 text-emerald-700 sm:flex-row sm:items-center">
      <CircleCheck aria-hidden="true" className="size-6 shrink-0" />
      <div className="flex-1">
        <b className="block text-[15px]">Formation terminée</b>
        <span className="text-sm">
          {code ? 'Votre certificat est prêt.' : 'Votre certificat est en préparation.'}
        </span>
      </div>
      {code ? (
        <Link to={`/certificates/${code}`} className={buttonClass('primary')}>
          <Award aria-hidden="true" className="size-5" />
          Voir mon certificat
        </Link>
      ) : (
        <span role="status" className="inline-flex items-center gap-2 text-sm font-medium">
          <Loader aria-hidden="true" className="size-4 motion-safe:animate-spin" />
          Certificat en préparation…
        </span>
      )}
    </div>
  );
}

function Hero({ course }: { course: LearnerCourseOutline }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const state = heroState(course);
  const stats = outlineStats(course.chapters);
  const left = remainingText(course);
  const enroll = useMutation({
    ...learnerEnrollMutation(),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: learnerGetCourseQueryKey({ path: { courseId: course.id } }),
        }),
        queryClient.invalidateQueries({ queryKey: learnerListMyCoursesInfiniteQueryKey() }),
      ]);
      const first = firstVideoId(course.chapters);
      if (first) void navigate(`/courses/${course.id}/videos/${first}`);
    },
    onError: (error) => toasts.showProblem(error),
  });

  return (
    <section className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card md:flex-row">
      <div className="md:w-90 md:flex-none">
        <CardCover
          src={course.coverUrl}
          title={course.title}
          gradient={coverGradient(course.id)}
          className="h-32 md:h-60"
        />
      </div>
      <div className="flex flex-1 flex-col justify-center gap-3 px-5 py-5 md:px-7 md:py-6">
        {course.enrolled && course.status === 'archived' && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-700"
          >
            <Info aria-hidden="true" className="size-4 shrink-0" />
            <span>Formation archivée : vous pouvez la terminer et obtenir votre certificat.</span>
          </div>
        )}
        {state === 'inProgress' && <StatusPill kind="inProgress" />}
        {state === 'completed' && <StatusPill kind="ready" label="Terminée" />}
        <h1 className="text-[28px] leading-[34px] font-bold tracking-tight">{course.title}</h1>
        <p className="text-[15px] leading-6 text-slate-600">{course.description}</p>
        {state === 'new' && (
          <>
            <p className="text-[13px] font-medium text-slate-500">{statsText(stats)}</p>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button
                loading={enroll.isPending}
                onClick={() => enroll.mutate({ path: { courseId: course.id } })}
              >
                <CirclePlay aria-hidden="true" className="size-5" />
                S'inscrire et commencer
              </Button>
              <span className="text-[13px] text-slate-500">Gratuit · ouvre la première vidéo</span>
            </div>
            <p className="text-[13px] leading-[18px] text-slate-600">
              Certificat : regardez chaque vidéo jusqu'au bout et réussissez les quiz requis.
            </p>
          </>
        )}
        {state !== 'new' && <Progress percent={course.progressPercent} />}
        {state === 'inProgress' && (
          <>
            {left && (
              <p className="text-[15px] leading-6">
                Il vous reste <b className="font-semibold">{left}</b> avant le certificat.
              </p>
            )}
            {course.nextAction && (
              <div>
                <Link
                  to={nextActionPath(course.id, course.nextAction)}
                  className={buttonClass('primary')}
                >
                  <CirclePlay aria-hidden="true" className="size-5" />
                  {nextActionLabel(course.nextAction)}
                </Link>
              </div>
            )}
          </>
        )}
        {state === 'completed' && <Certificate code={course.certificateCode} />}
      </div>
    </section>
  );
}

function CourseSkeleton() {
  return (
    <Loading className="flex flex-col gap-6">
      <Skeleton className="h-60 w-full" />
      <Skeleton className="h-6 w-40" />
      <Skeleton className="h-52 w-full" />
    </Loading>
  );
}

/** FR-LRN-2 (§4.2): hero with one main button, what is left, the outline. */
export function Component() {
  const { id = '' } = useParams();
  const course = useQuery({
    ...learnerGetCourseOptions({ path: { courseId: id } }),
    // P-10: a finished course waits for its certificate job; look again until the code exists.
    refetchInterval: (query) =>
      query.state.data?.completed && query.state.data.certificateCode === null
        ? CERTIFICATE_POLL_MS
        : false,
  });

  return (
    <div className="flex flex-col gap-6">
      {backLink}
      {course.isPending ? (
        <CourseSkeleton />
      ) : course.isError ? (
        <ErrorState error={course.error} onRetry={() => void course.refetch()} />
      ) : (
        <>
          <Hero course={course.data} />
          <Outline
            chapters={course.data.chapters}
            courseId={course.data.id}
            enrolled={course.data.enrolled}
            currentVideoId={
              course.data.nextAction?.kind === 'video' ? course.data.nextAction.videoId : null
            }
            aside="Vidéos dans l'ordre de votre choix · le quiz de fin de chapitre s'ouvre après ses vidéos"
          />
        </>
      )}
    </div>
  );
}
