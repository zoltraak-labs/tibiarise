import { Skeleton } from "@tibiarise/ui";

export default function PublicPartyLoading() {
  return (
    <div className="px-8 py-6 pb-12 min-h-dvh">
      <div className="space-y-2 pb-6 mb-6 border-b border-border">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-3 w-80" />
      </div>

      <div className="grid gap-[14px] sm:grid-cols-2 lg:grid-cols-3 mb-[14px]">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="bg-paper-2 border border-border rounded-md p-5 space-y-3"
          >
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-6 w-16" />
          </div>
        ))}
      </div>

      <div className="bg-paper-2 border border-border rounded-md p-5 space-y-3">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-5/6" />
        <Skeleton className="h-3 w-2/3" />
      </div>
    </div>
  );
}
