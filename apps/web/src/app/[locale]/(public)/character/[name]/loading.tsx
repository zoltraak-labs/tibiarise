import { Skeleton } from "@tibiarise/ui";

export default function CharacterProfileLoading() {
  return (
    <div>
      <div className="px-8 pt-6 pb-6 border-b border-border">
        <Skeleton className="h-3 w-40 mb-4" />
        <div className="flex justify-between items-end gap-6 flex-wrap">
          <div className="space-y-2">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-3 w-72" />
          </div>
          <Skeleton className="h-9 w-[280px] rounded-sm" />
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-[14px] px-8 mt-[14px] mb-[14px]">
        {Array.from({ length: 2 }).map((_, i) => (
          <div
            key={i}
            className="bg-paper-2 border border-border rounded-md p-5 space-y-3"
          >
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-4/5" />
          </div>
        ))}
      </div>

      <div className="px-8 mb-[14px]">
        <div className="bg-paper-2 border border-border rounded-md overflow-hidden">
          <div className="px-5 py-3 border-b border-border">
            <Skeleton className="h-3 w-40" />
          </div>
          <div className="p-5 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
