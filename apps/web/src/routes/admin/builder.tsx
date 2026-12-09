import { useQuery } from '@tanstack/react-query';
import { adminGetCourseOptions } from '@univerwin/contracts/query';
import { SearchX, Settings } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { problemCode, problemMessage } from '../../api/problem-messages';
import { BuilderTree } from '../../features/builder/BuilderTree';
import { publishBlockers } from '../../features/builder/builder-logic';
import { SettingsDrawer } from '../../features/builder/SettingsDrawer';
import { hasProcessing } from '../../features/builder/upload-rules';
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
  const course = useQuery({
    ...adminGetCourseOptions({ path: { courseId: id } }),
    refetchInterval: (query) => (hasProcessing(query.state.data) ? 2000 : false),
  });
  const crumbs = [{ label: 'Formations', to: '/admin' }];
  // A new key per opening gives the drawer a fresh copy of the course.
  const [settings, setSettings] = useState({ open: false, key: 0 });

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
      <div>
        <h1 className="text-[28px] leading-[34px] font-bold tracking-tight break-words">
          {data.title}
        </h1>
        <button
          type="button"
          onClick={() => setSettings(({ key }) => ({ open: true, key: key + 1 }))}
          className="mt-1 inline-flex min-h-8 items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-700"
        >
          <Settings aria-hidden="true" className="size-4" />
          Paramètres : description, couverture
        </button>
      </div>
      <Tabs label="Sections de la formation" items={sectionTabs(data.id)} />
      <PublishBanner course={data} blockers={blockers} />
      <BuilderTree course={data} />
      <SettingsDrawer
        key={settings.key}
        course={data}
        open={settings.open}
        onClose={() => setSettings(({ key }) => ({ open: false, key }))}
      />
    </AdminPage>
  );
}
