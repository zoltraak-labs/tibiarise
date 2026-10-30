import type * as React from "react";
import { cn } from "../utils/cn";
import { LoadingBar } from "./LoadingBar";

export interface PendingProps extends React.HTMLAttributes<HTMLDivElement> {
  /** True while newer content for this region is on its way. */
  pending: boolean;
  /** Accessible name for the loading bar, e.g. "Loading ranking". */
  label: string;
  /** Places the bar; defaults to the gap just above the region. */
  barClassName?: string;
}

/**
 * Keeps the last result on screen while a filter or page change refetches:
 * the region dims and a LoadingBar runs above it. Both wait 150ms, so fast
 * responses swap without a flash. Pair it with React Query's
 * `placeholderData: keepPreviousData` or a `useTransition` pending flag.
 */
export function Pending({
  pending,
  label,
  barClassName,
  className,
  children,
  ...props
}: PendingProps) {
  return (
    <div aria-busy={pending} className={cn("relative", className)} {...props}>
      {pending && (
        <LoadingBar
          label={label}
          className={cn(
            "absolute inset-x-8 -top-[9px] z-10 w-auto",
            barClassName,
          )}
        />
      )}
      <div
        className={cn(
          "transition-opacity duration-200",
          pending && "opacity-55 delay-150",
        )}
      >
        {children}
      </div>
    </div>
  );
}
