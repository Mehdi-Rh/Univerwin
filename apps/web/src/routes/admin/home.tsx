import { useInfiniteQuery } from '@tanstack/react-query';
import { adminListCoursesInfiniteOptions } from '@univerwin/contracts/query';
import type { AdminCourseListItem, AdminCoursesSummary } from '@univerwin/contracts/types';
import { BookOpen, ChartColumn, CircleCheck, Plus, Star, Users } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { AdminPage } from '../../layouts/AdminLayout';
import { NewCourseDialog } from '../../features/admin/NewCourseDialog';
import {
  activeTile,
  COURSE_TABS,
  completionLabel,
  emptyTabText,
  isFirstLaunch,
  percentText,
  ratioText,
  statusFromParam,
  tabPath,
} from '../../features/admin/home-logic';
import { Button } from '../../ui/Button';
import { Card, initials } from '../../ui/Card';
import { DataTable, type Column } from '../../ui/DataTable';
import { ProgressBar } from '../../ui/Progress';
import { StatusPill } from '../../ui/StatusPill';
import { EmptyState, ErrorState, Loading, LoadMore, Skeleton } from '../../ui/States';
import { Tabs } from '../../ui/Tabs';

type ColumnKey = 'title' | 'status' | 'enrolled' | 'active' | 'completion' | 'score';

const columns: Column<AdminCourseListItem, ColumnKey>[] = [
  {
    key: 'title',
    header: 'Formation',
    cell: (course) => (
      <Link
        to={`/admin/courses/${course.id}`}
        className="inline-flex items-center gap-3 font-medium text-slate-900 no-underline hover:text-indigo-700"
      >
        <span
          aria-hidden="true"
          className="inline-flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-indigo-600 text-xs font-bold text-indigo-50"
        >
          {course.coverUrl ? (
            <img src={course.coverUrl} alt="" loading="lazy" className="size-full object-cover" />
          ) : (
            initials(course.title)
          )}
        </span>
        {course.title}
      </Link>
    ),
  },
  { key: 'status', header: 'Statut', cell: (course) => <StatusPill kind={course.status} /> },
  { key: 'enrolled', header: 'Inscrits', cell: (course) => course.enrolled || '–' },
  {
    key: 'active',
    header: 'Actifs 7 j',
    cell: (course) => ratioText(course.active7d, course.enrolled),
  },
  {
    key: 'completion',
    header: 'Complétion',
    cell: (course) =>
      course.completionRate === null ? (
        '–'
      ) : (
        <div className="min-w-44">
          <ProgressBar value={course.completionRate} label={completionLabel(course)} />
        </div>
      ),
  },
  { key: 'score', header: 'Score moyen', cell: (course) => percentText(course.avgScore) },
];

function Kpi({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Users;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card className="flex flex-col gap-1 p-5">
      <span className="flex items-center gap-2 text-[13px] font-medium text-slate-600">
        <Icon aria-hidden="true" className="size-4 text-indigo-600" />
        {label}
      </span>
      <span className="text-[28px] leading-9 font-bold tracking-tight tabular-nums">{value}</span>
      <span className="text-[13px] text-slate-600">{hint}</span>
    </Card>
  );
}

function Kpis({ summary }: { summary: AdminCoursesSummary }) {
  const active = activeTile(summary);
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Kpi
        icon={Users}
        label="Apprenants"
        value={String(summary.learners)}
        hint="inscrits à au moins une formation"
      />
      <Kpi icon={ChartColumn} label="Actifs sur 7 jours" value={active.value} hint={active.hint} />
      <Kpi
        icon={CircleCheck}
        label="Complétion moyenne"
        value={percentText(summary.avgCompletion)}
        hint="moyenne des progressions"
      />
      <Kpi
        icon={Star}
        label="Score moyen"
        value={percentText(summary.avgScore)}
        hint="moyenne des meilleurs scores"
      />
    </div>
  );
}

function NewCourseButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="primary" onClick={onClick}>
      <Plus aria-hidden="true" className="size-4.5" />
      Nouvelle formation
    </Button>
  );
}

/** FR-STAT-1 (P-15): global indicators and every course with its key numbers. */
export function Component() {
  const [params] = useSearchParams();
  const status = statusFromParam(params.get('status'));
  const [creating, setCreating] = useState(false);
  const courses = useInfiniteQuery({
    ...adminListCoursesInfiniteOptions({ query: status ? { status } : undefined }),
    initialPageParam: {},
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const rows = courses.data?.pages.flatMap((page) => page.items) ?? [];
  const summary = courses.data?.pages[0]?.summary;
  const firstLaunch = !courses.isPending && !courses.isError && isFirstLaunch(status, rows.length);

  const body = (): ReactNode => {
    if (courses.isPending) {
      return (
        <Loading className="flex flex-col gap-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((key) => (
              <Skeleton key={key} className="h-28 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-72 w-full rounded-xl" />
        </Loading>
      );
    }
    if (courses.isError && rows.length === 0) {
      return (
        <ErrorState
          error={courses.error}
          title="Impossible de charger les formations."
          onRetry={() => void courses.refetch()}
        />
      );
    }
    if (firstLaunch) {
      return (
        <EmptyState
          icon={BookOpen}
          title="Aucune formation pour l'instant"
          text="Créez votre première formation : un titre suffit pour commencer."
          action={<NewCourseButton onClick={() => setCreating(true)} />}
        />
      );
    }
    return (
      <>
        {summary && <Kpis summary={summary} />}
        <section className="flex flex-col gap-4">
          <h2 className="text-lg leading-[26px] font-semibold">Formations</h2>
          <Tabs
            label="Statut des formations"
            items={COURSE_TABS.map((tab) => ({
              to: tabPath(tab.status),
              label: tab.label,
              active: tab.status === status,
            }))}
          />
          {rows.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title={status ? emptyTabText[status] : 'Aucune formation'}
            />
          ) : (
            <DataTable
              caption="Formations"
              columns={columns}
              rows={rows}
              rowKey={(course) => course.id}
            />
          )}
          {courses.isFetchNextPageError && (
            <ErrorState
              variant="inline"
              error={courses.error}
              title="Impossible de charger la suite."
              onRetry={() => void courses.fetchNextPage()}
            />
          )}
          <LoadMore
            hasMore={courses.hasNextPage}
            loading={courses.isFetchingNextPage}
            onClick={() => void courses.fetchNextPage()}
          />
        </section>
      </>
    );
  };

  return (
    <AdminPage crumbs={[{ label: 'Formations' }]}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] leading-[34px] font-bold tracking-tight">Tableau de bord</h1>
          {!firstLaunch && (
            <p className="mt-1 text-[15px] text-slate-600">
              Vue d&apos;ensemble de toutes les formations.
            </p>
          )}
        </div>
        {!firstLaunch && !courses.isPending && (
          <NewCourseButton onClick={() => setCreating(true)} />
        )}
      </div>
      {body()}
      <NewCourseDialog open={creating} onClose={() => setCreating(false)} />
    </AdminPage>
  );
}
