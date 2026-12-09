import { useInfiniteQuery } from '@tanstack/react-query';
import { learnerListCatalogueInfiniteOptions } from '@univerwin/contracts/query';
import { GraduationCap } from 'lucide-react';
import { CourseCard } from '../features/courses/CourseCard';
import { EmptyState, ErrorState, Loading, LoadMore, Skeleton } from '../ui/States';

const gridClass = 'grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3';

function CardSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
      <Skeleton className="h-28 rounded-none" />
      <div className="flex flex-col gap-2.5 p-5">
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="mt-2 h-11 w-full" />
      </div>
    </div>
  );
}

/** FR-LRN-1 (§4.1): published courses, newest first, loaded by cursor. */
export function Component() {
  const catalogue = useInfiniteQuery({
    ...learnerListCatalogueInfiniteOptions(),
    initialPageParam: {},
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const courses = catalogue.data?.pages.flatMap((page) => page.items) ?? [];

  const content = () => {
    if (catalogue.isPending) {
      return (
        <Loading className={gridClass}>
          {[1, 2, 3].map((key) => (
            <CardSkeleton key={key} />
          ))}
        </Loading>
      );
    }
    if (catalogue.isError && courses.length === 0) {
      return (
        <ErrorState
          error={catalogue.error}
          title="Impossible de charger les formations."
          onRetry={() => void catalogue.refetch()}
        />
      );
    }
    if (courses.length === 0) {
      return (
        <EmptyState
          icon={GraduationCap}
          title="Aucune formation publiée"
          text="Les nouvelles formations apparaîtront ici dès leur publication."
        />
      );
    }
    return (
      <>
        <div className={gridClass}>
          {courses.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
        {catalogue.isFetchNextPageError && (
          <ErrorState
            variant="inline"
            error={catalogue.error}
            title="Impossible de charger la suite."
            onRetry={() => void catalogue.fetchNextPage()}
          />
        )}
        <div className="flex flex-col items-center gap-2">
          <LoadMore
            hasMore={catalogue.hasNextPage}
            loading={catalogue.isFetchingNextPage}
            onClick={() => void catalogue.fetchNextPage()}
          />
          {catalogue.hasNextPage && (
            <span className="text-[13px] text-slate-500">
              {courses.length} formations affichées
            </span>
          )}
        </div>
      </>
    );
  };

  return (
    <div className="flex flex-col gap-7">
      <div>
        <h1 className="text-[28px] leading-[34px] font-bold tracking-tight">Catalogue</h1>
        <p className="mt-1 text-[15px] text-slate-600">
          Toutes les formations publiées. Ouvrez-en une pour voir son programme.
        </p>
      </div>
      {content()}
    </div>
  );
}
