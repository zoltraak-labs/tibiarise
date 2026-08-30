import { Skeleton } from "@tibiarise/ui";

export default function CharmFinderLoading() {
  return (
    <div className="px-8 py-6 pb-12 min-h-dvh">
      <div className="pb-6 mb-6 border-b border-border space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-3 w-72" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-[14px] items-start">
        <div className="bg-paper-2 border border-border rounded-md p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-border">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="space-y-1.5">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-9 w-full rounded-md" />
              </div>
            ))}
          </div>
          <Skeleton className="h-9 w-full rounded-md" />
        </div>

        <div className="bg-paper-2 border border-border rounded-md p-5 space-y-3">
          <Skeleton className="h-4 w-36" />
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
