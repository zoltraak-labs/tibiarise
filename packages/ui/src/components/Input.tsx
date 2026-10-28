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
          "flex h-11 w-full rounded-full border-0 bg-paper-3 px-4 text-base text-ink transition-colors duration-200 outline-none placeholder:text-ink-2 hover:bg-paper-4 focus-visible:bg-paper-4 sm:text-[14px]",
          error
            ? "ring-2 ring-danger"
            : "focus-visible:ring-2 focus-visible:ring-brand",
          "disabled:cursor-not-allowed disabled:opacity-50",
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
            <span className="text-[11px] text-danger mt-0.5">{error}</span>
          )}
        </div>
      );
    }

    return inputEl;
  },
);

Input.displayName = "Input";
