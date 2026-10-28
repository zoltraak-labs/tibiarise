import { Skeleton } from "@tibiarise/ui";
import { TOOL_PAGE_CLASS } from "./tool-header";

/** Skeleton of an Arsenal tool: header, input card on the left, result on the right. */
export function ToolLoading() {
  return (
    <div className={TOOL_PAGE_CLASS} aria-busy="true">
      <div className="space-y-2 px-1 pb-1 pt-4">
        <Skeleton className="h-4 w-48 rounded-full" />
        <Skeleton className="h-11 w-72 rounded-full" />
        <Skeleton className="h-4 w-80 max-w-full rounded-full" />
      </div>
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-[1_1_380px] space-y-3 rounded-[32px] bg-paper-2 p-[22px] shadow-[var(--shadow)]">
          <Skeleton className="h-5 w-40 rounded-full" />
          <Skeleton className="h-56 w-full rounded-[20px]" />
          <Skeleton className="h-11 w-full rounded-full" />
        </div>
        <div className="min-w-0 flex-[1.4_1_520px] space-y-3 rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]">
          <Skeleton className="h-4 w-36 rounded-full" />
          <Skeleton className="h-16 w-56 rounded-[18px]" />
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-[22px]" />
          ))}
        </div>
      </div>
    </div>
  );
}
