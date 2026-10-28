import { Skeleton } from "@tibiarise/ui";
import { cn } from "@/lib/utils";

/** Loading state shared by the account pages, in the new card shapes. */
export function AccountLoading({
  variant = "cards",
  narrow = false,
}: {
  /** "cards": grid of large cards. "kpis": KPI row plus one large card. */
  variant?: "cards" | "kpis";
  narrow?: boolean;
}) {
  return (
    <div
      aria-busy="true"
      className={cn(
        "mx-auto flex min-h-dvh w-full flex-col gap-4 px-4 pb-16 sm:px-8",
        narrow ? "max-w-[820px]" : "max-w-[1200px]",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-4 px-1 pt-2">
        <div className="space-y-2">
          <Skeleton className="h-11 w-56 rounded-full" />
          <Skeleton className="h-4 w-72 rounded-full" />
        </div>
        {!narrow && <Skeleton className="h-11 w-40 rounded-full" />}
      </div>
      {variant === "kpis" ? (
        <>
          <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-[118px] rounded-[24px]" />
            ))}
          </div>
          <Skeleton className="h-[360px] rounded-[32px]" />
        </>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,340px),1fr))] gap-4">
          {Array.from({ length: narrow ? 2 : 3 }).map((_, i) => (
            <Skeleton key={i} className="h-[260px] rounded-[32px]" />
          ))}
        </div>
      )}
    </div>
  );
}
