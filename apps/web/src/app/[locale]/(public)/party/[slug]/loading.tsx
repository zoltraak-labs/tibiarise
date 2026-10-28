import { Skeleton } from "@tibiarise/ui";

export default function PublicPartyLoading() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[1200px] flex-col gap-4 px-4 pb-16 sm:px-8">
      <Skeleton className="mt-4 h-5 w-40 rounded-full" />
      <Skeleton className="h-44 rounded-[36px]" />

      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[120px] rounded-[24px]" />
        ))}
      </div>

      <div className="flex flex-wrap items-start gap-4">
        <Skeleton className="h-[320px] min-w-0 flex-[999_1_560px] rounded-[32px]" />
        <Skeleton className="h-[320px] min-w-0 flex-[1_1_320px] rounded-[32px]" />
      </div>
    </div>
  );
}
