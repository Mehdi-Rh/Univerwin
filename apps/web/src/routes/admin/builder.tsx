import { useQuery } from '@tanstack/react-query';
import { adminGetCourseOptions } from '@univerwin/contracts/query';
import { SearchX } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { problemCode, problemMessage } from '../../api/problem-messages';
import { BuilderTree } from '../../features/builder/BuilderTree';
import { publishBlockers } from '../../features/builder/builder-logic';
import { PublishBanner } from '../../features/builder/PublishBanner';
import { StatusMenu } from '../../features/builder/StatusMenu';
import { AdminPage } from '../../layouts/AdminLayout';
import { buttonClass } from '../../ui/Button';
import { EmptyState, ErrorState, Loading, Skeleton } from '../../ui/States';
import { Tabs } from '../../ui/Tabs';

const sectionTabs = (courseId: string) => {
  const base = `/admin/courses/${courseId}`;
  return [
    { to: base, label: 'Contenu', active: true },
    { to: `${base}/stats`, label: 'Statistiques', active: false },
    { to: `${base}/learners`, label: 'Apprenants', active: false },
  ];
};

/** Board 10: the course builder (P-01). */
export function Component() {
  const { id = '' } = useParams();
  const course = useQuery(adminGetCourseOptions({ path: { courseId: id } }));
  const crumbs = [{ label: 'Formations', to: '/admin' }];

  if (course.isPending) {
    return (
      <AdminPage crumbs={[...crumbs, { label: 'Chargement…' }]}>
        <Loading className="flex flex-col gap-6">
          <Skeleton className="h-9 w-72" />
          <Skeleton className="h-11 w-full" />
          {[1, 2].map((key) => (
            <Skeleton key={key} className="h-56 w-full rounded-xl" />
          ))}
        </Loading>
      </AdminPage>
    );
  }

  if (course.isError) {
    const code = problemCode(course.error);
    // The shared 404 action points learners to the catalogue; an admin goes back to the list.
    if (code === 'course_not_found' || code === 'validation_failed') {
      const message = problemMessage({ code: 'course_not_found' });
      return (
        <AdminPage crumbs={[...crumbs, { label: 'Introuvable' }]}>
          <EmptyState
            icon={SearchX}
            title={message.title}
            text={message.detail}
            action={
              <Link to="/admin" className={buttonClass('secondary')}>
                Retour aux formations
              </Link>
            }
          />
        </AdminPage>
      );
    }
    return (
      <AdminPage crumbs={crumbs}>
        <ErrorState
          error={course.error}
          title="Impossible de charger la formation."
          onRetry={() => void course.refetch()}
        />
      </AdminPage>
    );
  }

  const data = course.data;
  const blockers = publishBlockers(data.chapters);
  return (
    <AdminPage
      crumbs={[...crumbs, { label: data.title }]}
      actions={<StatusMenu course={data} blockers={blockers.length} />}
    >
      <h1 className="text-[28px] leading-[34px] font-bold tracking-tight break-words">
        {data.title}
      </h1>
      <Tabs label="Sections de la formation" items={sectionTabs(data.id)} />
      <PublishBanner course={data} blockers={blockers} />
      <BuilderTree course={data} />
    </AdminPage>
  );
}
