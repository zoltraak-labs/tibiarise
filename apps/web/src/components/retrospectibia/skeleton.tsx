import { Skeleton } from "@tibiarise/ui";

/** Layout-shaped placeholder for the name entry, used by the route and the view. */
export function RetrospectibiaSkeleton({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-label={label}
      className="mx-auto flex min-h-[70dvh] w-full max-w-[720px] flex-col justify-center gap-4 px-4 py-16 sm:px-8"
    >
      <Skeleton className="h-4 w-16" />
      <Skeleton className="h-20 w-4/5" />
      <Skeleton className="h-6 w-full max-w-md" />
      <Skeleton className="mt-4 h-11 w-full rounded-full" />
    </div>
  );
}
