import { Skeleton } from "@tibiarise/ui";

export default function LootSplitLoading() {
  return (
    <div className="px-8 py-6 pb-12 min-h-dvh">
      <div className="pb-6 mb-6 border-b border-border space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-3 w-72" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[420px_1fr] gap-[14px] items-start">
        <div className="bg-paper-2 border border-border rounded-md p-5 space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="space-y-1.5">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-9 w-full rounded-md" />
            </div>
          ))}
          <Skeleton className="h-11 w-full rounded-md" />
        </div>

        <div className="bg-paper-2 border border-border rounded-md p-5 space-y-3">
          <Skeleton className="h-4 w-40" />
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
