import React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../utils/cn";

const cardVariants = cva(
  "bg-white border border-border-default font-sans overflow-hidden",
  {
    variants: {
      background: {
        white: "bg-white",
        paper2: "bg-paper-2",
        paper: "bg-paper",
      },
      radius: {
        sm: "rounded-sm", // 6px
        md: "rounded-md", // 10px
        lg: "rounded-lg", // 14px
        xl: "rounded-xl", // 20px
      },
      padding: {
        none: "p-0",
        sm: "p-4",
        md: "p-5", // default space-5 (24px padding or close)
        lg: "p-6",
      },
    },
    defaultVariants: {
      background: "paper2",
      radius: "lg",
      padding: "lg",
    },
  }
);

export interface CardProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof cardVariants> {}

export const Card: React.FC<CardProps> = ({
  className,
  background,
  radius,
  padding,
  children,
  ...props
}) => {
  return (
    <div
      className={cn(cardVariants({ background, radius, padding, className }))}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  children,
  ...props
}) => {
  return (
    <div className={cn("flex flex-col gap-1 mb-4", className)} {...props}>
      {children}
    </div>
  );
};

export const CardTitle: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({
  className,
  children,
  ...props
}) => {
  return (
    <h3
      className={cn(
        "text-[15px] font-medium text-ink tracking-[-0.01em] font-sans",
        className
      )}
      {...props}
    >
      {children}
    </h3>
  );
};

export const CardDescription: React.FC<
  React.HTMLAttributes<HTMLParagraphElement>
> = ({ className, children, ...props }) => {
  return (
    <p className={cn("text-[13px] text-ink-3 font-normal", className)} {...props}>
      {children}
    </p>
  );
};

export const CardContent: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  children,
  ...props
}) => {
  return (
    <div className={cn("text-[14px] text-ink-2 font-normal", className)} {...props}>
      {children}
    </div>
  );
};

export const CardFooter: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  children,
  ...props
}) => {
  return (
    <div className={cn("flex items-center justify-end gap-3 mt-5", className)} {...props}>
      {children}
    </div>
  );
};
