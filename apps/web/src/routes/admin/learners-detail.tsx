import { useQuery } from '@tanstack/react-query';
import { adminGetCourseLearnerOptions, adminGetCourseOptions } from '@univerwin/contracts/query';
import { ArrowLeft, SearchX } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { problemCode, problemMessage } from '../../api/problem-messages';
import { AttemptGroupCard, InlineBar } from '../../features/learners/LearnerParts';
import {
  formatDate,
  groupAttempts,
  initialsOf,
  quizSummary,
  relativeDay,
  videoLabel,
  videoState,
} from '../../features/learners/learners-logic';
import { AdminPage } from '../../layouts/AdminLayout';
import { buttonClass } from '../../ui/Button';
import { StatusPill } from '../../ui/StatusPill';
import { EmptyState, ErrorState, Loading, Skeleton } from '../../ui/States';

const section = 'flex flex-col gap-4';
const hint = 'text-[13px] text-slate-600';

/** Board 13, second frame: one learner (FR-STAT-4): header, credited videos, attempts with answers. */
export function Component() {
  const { id = '', userId = '' } = useParams();
  const learner = useQuery(adminGetCourseLearnerOptions({ path: { courseId: id, userId } }));
  const course = useQuery(adminGetCourseOptions({ path: { courseId: id } }));
  const listPath = `/admin/courses/${id}/learners`;
  const crumbs = [
    { label: 'Formations', to: '/admin' },
    { label: course.data?.title ?? 'Formation', to: `/admin/courses/${id}` },
    { label: 'Apprenants', to: listPath },
  ];

  if (learner.isPending) {
    return (
      <AdminPage crumbs={[...crumbs, { label: 'Chargement…' }]}>
        <Loading className="flex flex-col gap-6">
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-56 w-full rounded-xl" />
        </Loading>
      </AdminPage>
    );
  }

  if (learner.isError) {
    const code = problemCode(learner.error);
    if (
      code === 'learner_not_found' ||
      code === 'course_not_found' ||
      code === 'validation_failed'
    ) {
      const message = problemMessage({
        code: code === 'validation_failed' ? 'learner_not_found' : code,
      });
      return (
        <AdminPage crumbs={[...crumbs, { label: 'Introuvable' }]}>
          <EmptyState
            icon={SearchX}
            title={message.title}
            text={message.detail}
            action={
              <Link to={listPath} className={buttonClass('primary')}>
                Retour aux apprenants
              </Link>
            }
          />
        </AdminPage>
      );
    }
    return (
      <AdminPage crumbs={[...crumbs, { label: 'Apprenant' }]}>
        <ErrorState
          error={learner.error}
          title="Impossible de charger cet apprenant."
          onRetry={() => void learner.refetch()}
        />
      </AdminPage>
    );
  }

  const detail = learner.data;
  const groups = groupAttempts(detail.attempts);
  const facts: [string, string][] = [
    ['Inscription', formatDate(detail.enrolledAt)],
    ['Dernière activité', relativeDay(detail.lastActivityAt, new Date())],
    ['Quiz', quizSummary(detail, course.data)],
    ['Certificat', detail.certificateCode ?? 'pas encore'],
  ];

  return (
    <AdminPage crumbs={[...crumbs, { label: detail.name }]}>
      <Link
        to={listPath}
        className="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm text-slate-600 no-underline hover:text-slate-900"
      >
        <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
        Apprenants
      </Link>
      <section className="flex flex-col gap-5 rounded-xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center gap-4">
          <span
            aria-hidden="true"
            className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-indigo-600 font-bold text-indigo-50"
          >
            {initialsOf(detail.name)}
          </span>
          <div className="min-w-0 flex-1 basis-56">
            <h1 className="text-2xl leading-8 font-bold break-words">{detail.name}</h1>
            <span className="text-sm break-all text-slate-600">{detail.email}</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className={hint}>Progression</span>
            <InlineBar value={detail.progressPercent} label={`Progression de ${detail.name}`} />
          </div>
        </div>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {facts.map(([term, value]) => (
            <div key={term}>
              <dt className={hint}>{term}</dt>
              <dd className="text-sm font-medium break-all">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="learner-videos" className={section}>
        <div>
          <h2 id="learner-videos" className="text-lg leading-[26px] font-semibold">
            Vidéos
          </h2>
          <p className={hint}>
            Part réellement visionnée (crédit), pas la position du curseur. Validée à 90 %.
          </p>
        </div>
        {detail.videos.length === 0 ? (
          <EmptyState title="Aucune vidéo" text="Cette formation n'a pas encore de vidéo." />
        ) : (
          <ul className="flex flex-col divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white shadow-card">
            {detail.videos.map((video) => {
              const state = videoState(video);
              return (
                <li
                  key={video.videoId}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm"
                >
                  <span className="min-w-0 flex-1 basis-56 break-words">
                    {videoLabel(video, course.data)}
                  </span>
                  <InlineBar value={video.creditedPercent} label={`Crédit de ${video.title}`} />
                  {state === 'Validée' ? (
                    <StatusPill kind="ready" label="Validée" />
                  ) : (
                    <span className="text-[13px] text-slate-600">{state}</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="learner-attempts" className={section}>
        <div>
          <h2 id="learner-attempts" className="text-lg leading-[26px] font-semibold">
            Tentatives de quiz
          </h2>
          <p className={hint}>
            Groupées par quiz, la meilleure en évidence. Les questions et réponses sont celles vues
            à l'époque, même si le quiz a changé depuis.
          </p>
        </div>
        {groups.length === 0 ? (
          <EmptyState title="Aucune tentative" text="Cet apprenant n'a pas encore passé de quiz." />
        ) : (
          groups.map((group) => (
            <AttemptGroupCard key={group.quizId} group={group} course={course.data} />
          ))
        )}
      </section>
    </AdminPage>
  );
}
