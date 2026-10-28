import type * as React from "react";
import { cn } from "../utils/cn";

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-[14px] bg-paper-3 motion-reduce:animate-none",
        className,
      )}
      {...props}
    />
  );
}
