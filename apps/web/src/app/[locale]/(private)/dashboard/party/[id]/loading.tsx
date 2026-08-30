import { Skeleton } from "@tibiarise/ui";

export default function PartyDetailLoading() {
  return (
    <div className="py-10 px-7 min-h-dvh">
      <div className="space-y-2 mb-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-3 w-48" />
      </div>

      <div className="flex items-center gap-2 mb-7">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-28 rounded-md" />
        ))}
      </div>

      <div className="grid gap-[14px] sm:grid-cols-2 lg:grid-cols-4 mb-[14px]">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="bg-paper-2 border border-border rounded-md p-5 space-y-3"
          >
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-6 w-16" />
          </div>
        ))}
      </div>

      <div className="bg-paper-2 border border-border rounded-md p-5 space-y-3">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-4/5" />
        <Skeleton className="h-3 w-2/3" />
      </div>
    </div>
  );
}
