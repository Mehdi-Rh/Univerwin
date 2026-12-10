import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  adminGetCourseOptions,
  adminListCourseLearnersInfiniteOptions,
} from '@univerwin/contracts/query';
import type { AdminCourseLearner } from '@univerwin/contracts/types';
import { SearchX, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { problemCode, problemMessage } from '../../api/problem-messages';
import {
  countText,
  DEFAULT_SORT,
  isEligible,
  isSortKey,
  learnersQuery,
  learnersTabs,
  quizzesText,
  relativeDay,
  scoreText,
  type SortKey,
} from '../../features/learners/learners-logic';
import { InlineBar } from '../../features/learners/LearnerParts';
import { AdminPage } from '../../layouts/AdminLayout';
import { buttonClass } from '../../ui/Button';
import { DataTable, type Column, type Sort } from '../../ui/DataTable';
import { StatusPill } from '../../ui/StatusPill';
import { EmptyState, ErrorState, Loading, LoadMore, Skeleton } from '../../ui/States';
import { Tabs } from '../../ui/Tabs';

type ColumnKey = SortKey | 'quizzes' | 'score' | 'certificate';

const columnsFor = (courseId: string): Column<AdminCourseLearner, ColumnKey>[] => [
  {
    key: 'name',
    header: 'Apprenant',
    sortable: true,
    cell: (learner) => (
      <Link
        to={`/admin/courses/${courseId}/learners/${learner.userId}`}
        className="block text-slate-900 no-underline hover:text-indigo-700"
      >
        <b className="block font-medium">{learner.name}</b>
        <span className="text-[13px] text-slate-500">{learner.email}</span>
      </Link>
    ),
  },
  {
    key: 'progress',
    header: 'Progression',
    sortable: true,
    cell: (learner) => (
      <InlineBar value={learner.progressPercent} label={`Progression de ${learner.name}`} />
    ),
  },
  { key: 'quizzes', header: 'Quiz', cell: quizzesText },
  { key: 'score', header: 'Score moyen', cell: (learner) => scoreText(learner.avgBestScore) },
  {
    key: 'lastActivity',
    header: 'Dernière activité',
    sortable: true,
    cell: (learner) => relativeDay(learner.lastActivityAt, new Date()),
  },
  {
    key: 'certificate',
    header: 'Certificat',
    cell: (learner) =>
      isEligible(learner) ? (
        <StatusPill kind="ready" label="Éligible" />
      ) : (
        <span className="text-slate-500">–</span>
      ),
  },
];

/** Board 13: learners of a course (FR-STAT-3), sortable, "Charger plus" pagination. */
export function Component() {
  const { id = '' } = useParams();
  const [sort, setSort] = useState<Sort<SortKey>>(DEFAULT_SORT);
  const course = useQuery(adminGetCourseOptions({ path: { courseId: id } }));
  // A new sort changes the query key: the cursor of the old order is dropped.
  const learners = useInfiniteQuery({
    ...adminListCourseLearnersInfiniteOptions({
      path: { courseId: id },
      query: learnersQuery(sort),
    }),
    initialPageParam: { path: { courseId: id } },
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const rows = learners.data?.pages.flatMap((page) => page.items) ?? [];
  const title = course.data?.title ?? 'Apprenants';
  const crumbs = [{ label: 'Formations', to: '/admin' }];

  if (learners.isError && rows.length === 0 && problemCode(learners.error) === 'course_not_found') {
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

  const body = () => {
    if (learners.isPending) {
      return (
        <Loading className="flex flex-col gap-4">
          <Skeleton className="h-4 w-80" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </Loading>
      );
    }
    if (learners.isError && rows.length === 0) {
      return (
        <ErrorState
          error={learners.error}
          title="Impossible de charger les apprenants."
          onRetry={() => void learners.refetch()}
        />
      );
    }
    if (rows.length === 0) {
      return (
        <EmptyState
          icon={Users}
          title="Aucun apprenant inscrit"
          text="Les apprenants apparaissent ici dès leur inscription depuis le catalogue."
        />
      );
    }
    return (
      <>
        <p className="text-[13px] text-slate-500">
          {countText(rows.length, learners.hasNextPage)} · score moyen = moyenne des meilleurs
          scores
        </p>
        <DataTable
          caption="Apprenants de la formation"
          columns={columnsFor(id)}
          rows={rows}
          rowKey={(learner) => learner.userId}
          sort={sort}
          onSort={(next) => isSortKey(next.key) && setSort({ key: next.key, dir: next.dir })}
        />
        {learners.isError && (
          <ErrorState
            variant="inline"
            error={learners.error}
            title="Impossible de charger la suite."
            onRetry={() => void learners.fetchNextPage()}
          />
        )}
        <LoadMore
          hasMore={learners.hasNextPage}
          loading={learners.isFetchingNextPage}
          onClick={() => void learners.fetchNextPage()}
        />
      </>
    );
  };

  return (
    <AdminPage crumbs={[...crumbs, { label: title }]}>
      <h1 className="text-[28px] leading-[34px] font-bold tracking-tight break-words">{title}</h1>
      <Tabs label="Sections de la formation" items={learnersTabs(id)} />
      {body()}
    </AdminPage>
  );
}
