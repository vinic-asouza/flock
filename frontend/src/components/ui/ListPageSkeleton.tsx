import { Skeleton } from './Skeleton';

interface ListPageSkeletonProps {
  /** Number of card placeholders in the grid. */
  cards?: number;
}

/** Generic list-page chrome skeleton (header + filters + card grid). */
export function ListPageSkeleton({ cards = 8 }: ListPageSkeletonProps) {
  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-label="Carregando…">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-10 w-32" />
      </div>

      <div className="flex flex-nowrap items-end gap-2 w-full">
        <div className="min-w-[200px] flex-1 flex flex-col gap-1">
          <Skeleton className="h-3.5 w-10" />
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
        <div className="flex-shrink-0 flex flex-nowrap gap-3 items-center">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-24 rounded-lg" />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {Array.from({ length: cards }).map((_, index) => (
          <div
            key={index}
            className="bg-white rounded-lg border border-primary/10 p-4 space-y-3"
          >
            <div className="flex items-center space-x-3">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="space-y-2 flex-1">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        ))}
      </div>
    </div>
  );
}
