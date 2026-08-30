import { Skeleton } from "@tibiarise/ui";

export default function ExperienceSimulatorLoading() {
  return (
    <div className="mx-auto w-full flex flex-col gap-10 py-6">
      <div className="pb-6 mb-0 border-b border-border space-y-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-3 w-80" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7">
          <div className="bg-paper-2 border border-border rounded-md p-6 space-y-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="space-y-1.5">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-10 w-full rounded-md" />
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="bg-paper-2 border border-border rounded-md p-6 space-y-3">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-3 w-3/4" />
          </div>
        </div>
      </div>
    </div>
  );
}
