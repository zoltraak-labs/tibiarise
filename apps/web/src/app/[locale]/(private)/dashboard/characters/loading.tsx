import { Skeleton } from "@tibiarise/ui";

export default function CharactersLoading() {
  return (
    <div className="px-8 py-6 pb-12 min-h-dvh">
      <div className="flex items-start justify-between mb-7">
        <div className="space-y-2">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-3 w-56" />
        </div>
        <Skeleton className="h-10 w-44 rounded-md" />
      </div>

      <div className="grid gap-[14px] sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="bg-paper-2 border border-border rounded-md p-5 space-y-3"
          >
            <div className="flex items-center gap-3">
              <Skeleton className="w-10 h-10 rounded-full" />
              <div className="space-y-2 flex-1">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
            <Skeleton className="h-3 w-3/4" />
            <Skeleton className="h-8 w-full rounded-md" />
          </div>
        ))}
      </div>
    </div>
  );
}
