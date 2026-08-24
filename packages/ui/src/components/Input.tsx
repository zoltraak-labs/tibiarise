import * as React from "react";
import { cn } from "../utils/cn";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = "text", label, error, id, ...props }, ref) => {
    const inputEl = (
      <input
        type={type}
        id={id}
        className={cn(
          "flex w-full bg-background border rounded-md px-[14px] py-[10px] text-base sm:text-[13px] text-foreground transition-all duration-200 outline-none placeholder:text-muted-foreground",
          error
            ? "border-terra focus:border-terra focus:ring-3 focus:ring-terra-light/50"
            : "border-border-strong focus:border-sage focus:ring-3 focus:ring-sage-light",
          "disabled:opacity-50 disabled:bg-paper-2 disabled:cursor-not-allowed",
          className,
        )}
        ref={ref}
        {...props}
      />
    );

    if (label || error) {
      return (
        <div className="flex flex-col gap-1.5 w-full font-sans">
          {label && (
            <label
              htmlFor={id}
              className="text-[12px] font-medium text-ink-2 select-none"
            >
              {label}
            </label>
          )}
          {inputEl}
          {error && (
            <span className="text-[11px] text-terra mt-0.5">{error}</span>
          )}
        </div>
      );
    }

    return inputEl;
  },
);

Input.displayName = "Input";
