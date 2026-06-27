import React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../utils/cn";

const badgeVariants = cva(
  "inline-flex items-center gap-1 font-mono text-[11px] font-medium py-1 px-[10px] rounded-full uppercase tracking-[0.04em] select-none",
  {
    variants: {
      variant: {
        sage: "bg-sage-light text-sage-dark",
        terra: "bg-terra-light text-terra",
        neutral: "bg-paper-2 text-ink-3 border border-border-default",
        ink: "bg-ink text-paper",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export const Badge: React.FC<BadgeProps> = ({
  className,
  variant,
  ...props
}) => {
  return (
    <span className={cn(badgeVariants({ variant, className }))} {...props} />
  );
};
