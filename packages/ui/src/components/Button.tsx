import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "../utils/cn";

const buttonVariants = cva(
  // The ::after layer keeps a 44×44px hit area even when the visual size is
  // smaller (sm and icon sizes on wider screens).
  "relative inline-flex min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 items-center justify-center whitespace-nowrap font-sans text-[13px] rounded-full select-none transition-[filter,transform,background-color,color,box-shadow] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.97] after:absolute after:left-1/2 after:top-1/2 after:h-full after:min-h-11 after:w-full after:min-w-11 after:-translate-x-1/2 after:-translate-y-1/2 after:content-[''] focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-paper disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-brand text-[#0d0e10] font-medium tracking-[-0.01em] hover:brightness-110",
        destructive: "bg-danger text-paper font-medium hover:brightness-110",
        outline:
          "bg-transparent text-ink font-normal shadow-[inset_0_0_0_1.5px_var(--paper-4)] hover:bg-paper-3",
        secondary: "bg-paper-3 text-ink font-normal hover:bg-paper-4",
        ghost: "hover:bg-paper-2 hover:text-ink",
        link: "text-brand-text font-medium underline underline-offset-3 decoration-brand/50 hover:decoration-brand",
        accent:
          "bg-brand text-[#0d0e10] font-semibold tracking-[-0.01em] hover:brightness-105",
      },
      size: {
        default: "h-11 px-5",
        sm: "px-3 py-1.5 text-xs",
        lg: "px-6 py-3 text-sm",
        icon: "h-11 w-11 sm:h-10 sm:w-10 p-0",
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
