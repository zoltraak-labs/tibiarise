import { Skeleton } from "@tibiarise/ui";
import { TOOL_PAGE_CLASS } from "@/components/tools/tool-header";

function ColumnSkeleton() {
  return (
    <div className="flex flex-col items-center gap-2.5">
      <Skeleton className="size-28 rounded-full" />
      <Skeleton className="h-8 w-40 rounded-full" />
      <Skeleton className="h-11 w-full max-w-[220px] rounded-full" />
    </div>
  );
}

/** Same container and blocks as the compare page, so nothing jumps on load. */
export default function CompareCharactersLoading() {
  return (
    <div className={TOOL_PAGE_CLASS} aria-busy="true">
      <div className="space-y-3 px-1 pb-1 pt-4">
        <Skeleton className="h-4 w-20 rounded-full" />
        <Skeleton className="h-11 w-72 max-w-full rounded-full" />
      </div>

      <div className="grid grid-cols-1 items-center gap-5 rounded-[36px] bg-paper-2 p-5 shadow-[var(--shadow)] sm:p-7 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <ColumnSkeleton />
        <Skeleton className="mx-auto size-[52px] rounded-full" />
        <ColumnSkeleton />
      </div>

      <div className="space-y-4 rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-3 w-full rounded-full" />
        ))}
      </div>
    </div>
  );
}
