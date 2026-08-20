import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "../utils/cn";

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap font-sans text-[13px] rounded-sm select-none transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-sage-light focus:ring-offset-1 disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-ink text-paper font-medium tracking-[-0.01em] hover:bg-ink-2",
        destructive: "bg-terra text-white font-medium hover:bg-terra/90",
        outline:
          "bg-transparent text-ink-2 font-normal border border-border-strong hover:bg-paper-2 hover:text-ink hover:border-ink-3",
        secondary:
          "bg-paper-2 text-ink-2 font-normal hover:bg-paper-3 hover:text-ink",
        ghost: "hover:bg-paper-2 hover:text-ink",
        link: "text-sage font-medium hover:text-sage-dark underline underline-offset-3 decoration-sage-mid focus:ring-0",
        accent:
          "bg-sage text-sage-contrast font-medium tracking-[-0.01em] hover:bg-sage-dark hover:text-sage-contrast",
      },
      size: {
        // 44px minimum so the default button clears the touch-target floor.
        default: "min-h-11 px-5 py-[10px]",
        sm: "px-3 py-1.5 text-xs",
        lg: "px-6 py-3 text-sm",
        icon: "h-10 w-10 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);

Button.displayName = "Button";

export { buttonVariants };
