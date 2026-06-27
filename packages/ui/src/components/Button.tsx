import React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../utils/cn"; // we will create a cn utility

const buttonVariants = cva(
  "inline-flex items-center justify-center font-sans text-[13px] rounded-sm select-none transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-sage-light focus:ring-offset-1 disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
  {
    variants: {
      variant: {
        primary: "bg-ink text-paper font-medium tracking-[-0.01em] hover:bg-ink-2",
        secondary: "bg-transparent text-ink-2 font-normal border border-border-strong hover:bg-paper-2 hover:text-ink hover:border-ink-3",
        accent: "bg-sage text-white font-medium tracking-[-0.01em] hover:bg-sage-dark",
        text: "bg-transparent text-sage font-medium p-0 rounded-none hover:text-sage-dark underline underline-offset-3 decoration-sage-mid focus:ring-0",
      },
      size: {
        default: "px-5 py-[10px]",
        sm: "px-3 py-1.5 text-xs",
        lg: "px-6 py-3 text-sm",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);

Button.displayName = "Button";
