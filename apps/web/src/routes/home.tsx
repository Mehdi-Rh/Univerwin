import { useInfiniteQuery } from '@tanstack/react-query';
import { learnerListMyCoursesInfiniteOptions } from '@univerwin/contracts/query';
import { GraduationCap } from 'lucide-react';
import { Link } from 'react-router';
import { useMe } from '../app/use-me';
import { MyCourseCard, ResumeCard } from '../features/courses/MyCourseCard';
import { hasCertificatePending, splitMyCourses } from '../features/courses/my-courses';
import { buttonClass } from '../ui/Button';
import { EmptyState, ErrorState, Loading, LoadMore, Skeleton } from '../ui/States';

const gridClass = 'grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3';
const CERTIFICATE_POLL_MS = 4000;

function CardSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
      <Skeleton className="h-28 rounded-none" />
      <div className="flex flex-col gap-2.5 p-5">
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-2 w-full" />
        <Skeleton className="mt-2 h-11 w-full" />
      </div>
    </div>
  );
}

function Section({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="flex items-baseline gap-2 text-lg leading-[26px] font-semibold">
        {title}
        <span className="text-[13px] font-medium text-slate-500">{count}</span>
      </h2>
      <div className={gridClass}>{children}</div>
    </section>
  );
}

/** FR-LRN-11 (§4.7, P-14): resume card, En cours, Terminées. */
export function Component() {
  const me = useMe();
  const myCourses = useInfiniteQuery({
    ...learnerListMyCoursesInfiniteOptions(),
    initialPageParam: {},
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    // P-10: a finished course waits for its certificate job; look again until the code exists.
    refetchInterval: (query) =>
      hasCertificatePending(query.state.data?.pages.flatMap((page) => page.items) ?? [])
        ? CERTIFICATE_POLL_MS
        : false,
  });
  const courses = myCourses.data?.pages.flatMap((page) => page.items) ?? [];
  const { resume, inProgress, completed } = splitMyCourses(courses);
  const firstName = me.data?.name.split(' ')[0];

  const content = () => {
    if (myCourses.isPending) {
      return (
        <Loading className="flex flex-col gap-8">
          <Skeleton className="h-50 w-full" />
          <div className={gridClass}>
            {[1, 2, 3].map((key) => (
              <CardSkeleton key={key} />
            ))}
          </div>
        </Loading>
      );
    }
    if (myCourses.isError && courses.length === 0) {
      return (
        <ErrorState
          error={myCourses.error}
          title="Impossible de charger vos formations."
          onRetry={() => void myCourses.refetch()}
        />
      );
    }
    if (courses.length === 0) {
      return (
        <EmptyState
          icon={GraduationCap}
          title="Aucune formation pour l'instant"
          text="Choisissez une formation dans le catalogue pour commencer."
          action={
            <Link to="/catalogue" className={buttonClass('primary')}>
              Voir le catalogue
            </Link>
          }
        />
      );
    }
    return (
      <>
        {resume && <ResumeCard course={resume} />}
        {inProgress.length > 0 && (
          <Section title="En cours" count={inProgress.length}>
            {inProgress.map((course) => (
              <MyCourseCard key={course.id} course={course} />
            ))}
          </Section>
        )}
        {completed.length > 0 && (
          <Section title="Terminées" count={completed.length}>
            {completed.map((course) => (
              <MyCourseCard key={course.id} course={course} />
            ))}
          </Section>
        )}
        {myCourses.isFetchNextPageError && (
          <ErrorState
            variant="inline"
            error={myCourses.error}
            title="Impossible de charger la suite."
            onRetry={() => void myCourses.fetchNextPage()}
          />
        )}
        <LoadMore
          hasMore={myCourses.hasNextPage}
          loading={myCourses.isFetchingNextPage}
          onClick={() => void myCourses.fetchNextPage()}
        />
      </>
    );
  };

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-[28px] leading-[34px] font-bold tracking-tight">Mes formations</h1>
        {firstName && (
          <p className="mt-1 text-[15px] text-slate-600">
            Bonjour {firstName}, reprenez où vous en étiez.
          </p>
        )}
      </div>
      {content()}
    </div>
  );
}
