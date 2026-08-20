import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "../utils/cn";

const badgeVariants = cva(
  "inline-flex items-center gap-1 font-mono text-[11px] font-medium py-1 px-[10px] rounded-full uppercase tracking-[0.04em] select-none border",
  {
    variants: {
      variant: {
        default: "bg-ink text-paper border-transparent",
        secondary: "bg-paper-2 text-ink-3 border-border-default",
        destructive: "bg-terra-light text-terra-text border-transparent",
        outline: "bg-transparent text-ink-2 border-border-strong",
        neutral: "bg-paper-2 text-ink-3 border-border-default",
        sage: "bg-sage-light text-sage-dark border-transparent",
        terra: "bg-terra-light text-terra-text border-transparent",
        ink: "bg-ink text-paper border-transparent",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  },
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
export { badgeVariants };
