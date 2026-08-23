import { Card, Skeleton } from "@tibiarise/ui";

export default function SettingsLoading() {
  return (
    <div className="px-8 py-6 pb-12 min-h-dvh space-y-6">
      <div className="space-y-2 pb-6 border-b border-border">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-3 w-56" />
      </div>

      {Array.from({ length: 2 }).map((_, i) => (
        <Card
          key={i}
          radius="md"
          padding="none"
          className="overflow-hidden border border-border"
        >
          <div className="px-5 py-3 border-b border-border">
            <Skeleton className="h-3 w-24" />
          </div>
          <div className="p-5 space-y-3">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </Card>
      ))}
    </div>
  );
}
