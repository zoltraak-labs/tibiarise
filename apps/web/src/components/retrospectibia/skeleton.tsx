import { Skeleton } from "@tibiarise/ui";

/** Layout-shaped placeholder for the name entry, used by the route and the view. */
export function RetrospectibiaSkeleton({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-label={label}
      className="mx-auto grid w-full max-w-[1200px] gap-10 px-4 py-10 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(280px,420px)] lg:gap-16 lg:py-16"
    >
      <div className="flex flex-col gap-4">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-20 w-4/5 max-w-md" />
        <Skeleton className="h-6 w-full max-w-lg" />
        <Skeleton className="mt-4 h-11 w-full rounded-full" />
      </div>
      <Skeleton className="hidden h-72 rounded-[24px] lg:block" />
    </div>
  );
}
