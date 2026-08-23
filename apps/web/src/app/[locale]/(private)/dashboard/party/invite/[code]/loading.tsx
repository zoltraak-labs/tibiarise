import { Skeleton } from "@tibiarise/ui";

export default function PartyInviteLoading() {
  return (
    <div className="flex items-center justify-center min-h-dvh px-8 py-6">
      <div className="w-full max-w-md bg-paper-2 border border-border rounded-md p-6 space-y-4">
        <Skeleton className="w-10 h-10 rounded-full" />
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-4/5" />
        <Skeleton className="h-9 w-full rounded-md" />
      </div>
    </div>
  );
}
