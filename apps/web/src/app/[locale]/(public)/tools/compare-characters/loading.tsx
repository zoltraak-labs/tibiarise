import { Skeleton } from "@tibiarise/ui";

export default function CompareCharactersLoading() {
  return (
    <div className="mx-auto w-full flex flex-col gap-10 py-6">
      <div className="pb-6 mb-0 border-b border-border space-y-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-3 w-72" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-[14px] -mt-4">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="space-y-1.5">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-10 w-full rounded-md" />
          </div>
        ))}
      </div>

      <div className="bg-paper-2 border border-border rounded-md p-5 -mt-4">
        <div className="grid grid-cols-[1fr_100px_1fr] gap-3 items-center mb-4 pb-4 border-b border-border">
          <Skeleton className="h-4 w-28 justify-self-end" />
          <Skeleton className="h-3 w-16 justify-self-center" />
          <Skeleton className="h-4 w-28" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="grid grid-cols-[1fr_100px_1fr] gap-3 items-center"
            >
              <Skeleton className="h-3 w-24 justify-self-end" />
              <Skeleton className="h-3 w-12 justify-self-center" />
              <Skeleton className="h-3 w-24" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
