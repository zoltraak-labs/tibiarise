import { cva, type VariantProps } from "class-variance-authority";
import type React from "react";
import { cn } from "../utils/cn";

const feedbackBannerVariants = cva(
  "flex items-center gap-2.5 text-[13px] px-3.5 py-[11px] rounded-sm border font-sans",
  {
    variants: {
      variant: {
        success: "bg-sage-light border-sage-mid/20 text-sage-dark",
        error: "bg-terra-light border-terra/20 text-terra-text",
      },
    },
    defaultVariants: {
      variant: "success",
    },
  },
);

export interface FeedbackBannerProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof feedbackBannerVariants> {
  icon?: React.ReactNode;
}

export const FeedbackBanner: React.FC<FeedbackBannerProps> = ({
  className,
  variant,
  icon,
  children,
  ...props
}) => {
  const defaultIcon = variant === "error" ? "↓" : "↑";

  return (
    <div
      className={cn(feedbackBannerVariants({ variant, className }))}
      {...props}
    >
      <span className="font-mono text-[14px] leading-none select-none">
        {icon !== undefined ? icon : defaultIcon}
      </span>
      <div>{children}</div>
    </div>
  );
};

export interface ToastProps extends React.HTMLAttributes<HTMLDivElement> {
  dotColor?: string;
}

export const Toast: React.FC<ToastProps> = ({
  className,
  children,
  dotColor = "bg-sage-mid",
  ...props
}) => {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-3 bg-ink text-paper px-4 py-3 rounded-md text-[13px] font-normal shadow-sm font-sans",
        className,
      )}
      {...props}
    >
      <div className={cn("w-1.5 h-1.5 rounded-full shrink-0", dotColor)} />
      <div>{children}</div>
    </div>
  );
};
