import { cn } from "../utils/cn";

export interface LoadingBarProps {
  /** Accessible name, e.g. "Loading ranking". */
  label: string;
  className?: string;
}

/**
 * Indeterminate hairline for work in flight while the current content stays
 * on screen. Use a Skeleton instead when there is nothing to show yet.
 */
export function LoadingBar({ label, className }: LoadingBarProps) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      className={cn(
        "tr-loading-bar relative h-0.5 w-full overflow-hidden rounded-full bg-brand/15",
        className,
      )}
    >
      <span className="tr-loading-bar-fill absolute inset-y-0 rounded-full bg-brand" />
    </div>
  );
}
