import { Skeleton } from "@tibiarise/ui";

const card = "rounded-[32px] bg-paper-2 shadow-[var(--shadow)]";

/** Mirrors the character page: header, KPIs, achievements, chart and side column. */
export default function CharacterProfileLoading() {
  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-4 pb-[72px] pt-2 sm:px-8">
      <div className={`${card} flex flex-wrap items-center gap-7 p-6 sm:p-8`}>
        <div className="flex min-w-0 flex-[999_1_460px] flex-col gap-6 sm:flex-row sm:items-center">
          <Skeleton className="size-[140px] shrink-0 rounded-full" />
          <div className="flex flex-col gap-3">
            <Skeleton className="h-6 w-56 rounded-full" />
            <Skeleton className="h-14 w-64 rounded-2xl" />
            <Skeleton className="h-7 w-72 rounded-full" />
          </div>
        </div>
        <div className="flex flex-[1_1_340px] items-center justify-end gap-6">
          <Skeleton className="size-[136px] rounded-full" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-11 w-40 rounded-full" />
            <Skeleton className="h-11 w-48 rounded-full" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-[132px] rounded-[24px]" />
        ))}
      </div>

      <div className={`${card} p-7`}>
        <Skeleton className="h-8 w-48 rounded-xl" />
        <div className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-[104px] rounded-[24px]" />
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-start gap-4">
        <div className={`${card} min-w-0 flex-[999_1_560px] p-6`}>
          <Skeleton className="h-7 w-56 rounded-xl" />
          <Skeleton className="mt-7 h-[230px] w-full rounded-2xl" />
        </div>
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          <Skeleton className="h-[220px] rounded-[32px]" />
          <Skeleton className="h-[220px] rounded-[32px]" />
        </div>
      </div>
    </div>
  );
}
