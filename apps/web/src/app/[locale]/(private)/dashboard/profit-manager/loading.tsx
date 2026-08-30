import { Skeleton } from "@tibiarise/ui";

export default function ProfitManagerLoading() {
  return (
    <div className="px-8 py-6 pb-12 min-h-dvh">
      <div className="space-y-2 mb-7">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-3 w-72" />
      </div>

      <div className="grid gap-[14px] sm:grid-cols-2 lg:grid-cols-3 mb-6">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="bg-paper-2 border border-border rounded-md p-5 space-y-3"
          >
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-6 w-20" />
          </div>
        ))}
      </div>

      <div className="bg-paper-2 border border-border rounded-md overflow-hidden">
        <div className="px-5 py-3 border-b border-border">
          <Skeleton className="h-3 w-32" />
        </div>
        <div className="p-5 space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
