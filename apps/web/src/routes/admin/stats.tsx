import { useQuery } from '@tanstack/react-query';
import { adminGetCourseOptions, adminGetCourseStatsOptions } from '@univerwin/contracts/query';
import { SearchX } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { problemCode, problemMessage } from '../../api/problem-messages';
import {
  Block,
  ChapterBars,
  DropCharts,
  KpiRow,
  QuizCards,
} from '../../features/stats/StatsBlocks';
import { hasData, kpis } from '../../features/stats/stats-logic';
import { AdminPage } from '../../layouts/AdminLayout';
import { buttonClass } from '../../ui/Button';
import { EmptyState, ErrorState, Loading, Skeleton } from '../../ui/States';
import { Tabs } from '../../ui/Tabs';

const sectionTabs = (courseId: string) => {
  const base = `/admin/courses/${courseId}`;
  return [
    { to: base, label: 'Contenu', active: false },
    { to: `${base}/stats`, label: 'Statistiques', active: true },
    { to: `${base}/learners`, label: 'Apprenants', active: false },
  ];
};

/** Board 12: course statistics (FR-STAT-2). Only progress and attempts feed it (R-ED-08). */
export function Component() {
  const { id = '' } = useParams();
  const stats = useQuery(adminGetCourseStatsOptions({ path: { courseId: id } }));
  const course = useQuery(adminGetCourseOptions({ path: { courseId: id } }));
  const crumbs = [{ label: 'Formations', to: '/admin' }];
  const title = course.data?.title ?? 'Statistiques';

  if (stats.isPending) {
    return (
      <AdminPage crumbs={[...crumbs, { label: 'Chargement…' }]}>
        <Loading className="flex flex-col gap-6">
          <Skeleton className="h-9 w-72" />
          <Skeleton className="h-11 w-full" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((key) => (
              <Skeleton key={key} className="h-28 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-56 w-full rounded-xl" />
        </Loading>
      </AdminPage>
    );
  }

  if (stats.isError) {
    const code = problemCode(stats.error);
    if (code === 'course_not_found' || code === 'validation_failed') {
      const message = problemMessage({ code: 'course_not_found' });
      return (
        <AdminPage crumbs={[...crumbs, { label: 'Introuvable' }]}>
          <EmptyState
            icon={SearchX}
            title={message.title}
            text={message.detail}
            action={
              <Link to="/admin" className={buttonClass('primary')}>
                Retour aux formations
              </Link>
            }
          />
        </AdminPage>
      );
    }
    return (
      <AdminPage crumbs={[...crumbs, { label: title }]}>
        <ErrorState
          error={stats.error}
          title="Impossible de charger les statistiques."
          onRetry={() => void stats.refetch()}
        />
      </AdminPage>
    );
  }

  const data = stats.data;
  const filled = hasData(data);
  return (
    <AdminPage crumbs={[...crumbs, { label: title }]}>
      <h1 className="text-[28px] leading-[34px] font-bold tracking-tight break-words">{title}</h1>
      <Tabs label="Sections de la formation" items={sectionTabs(id)} />
      <KpiRow items={kpis(data)} />
      <Block
        id="stats-chapters"
        title="Chapitres"
        definition="Part des inscrits qui ont terminé toutes les vidéos et quiz requis du chapitre."
        empty={!filled || data.chapters.length === 0}
      >
        <ChapterBars chapters={data.chapters} enrolled={data.enrolled} />
      </Block>
      <Block
        id="stats-quizzes"
        title="Quiz"
        definition="Taux de réussite = apprenants ayant au moins une tentative réussie / apprenants ayant tenté."
        empty={!filled || data.quizzes.length === 0}
      >
        <QuizCards quizzes={data.quizzes} />
      </Block>
      <Block
        id="stats-videos"
        title="Vidéos · décrochage"
        definition="Nombre d'apprenants ayant vu chaque tranche de 10 % (crédit validé). Survolez une barre pour le détail."
        empty={!filled || data.videos.length === 0}
      >
        <DropCharts videos={data.videos} />
      </Block>
    </AdminPage>
  );
}
