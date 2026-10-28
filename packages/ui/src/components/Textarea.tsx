import * as React from "react";
import { cn } from "../utils/cn";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, id, ...props }, ref) => {
    const textareaEl = (
      <textarea
        id={id}
        className={cn(
          "flex min-h-[80px] w-full resize-y rounded-[20px] border-0 bg-paper-3 px-4 py-3 font-sans text-base text-ink transition-colors duration-200 outline-none placeholder:text-ink-2 hover:bg-paper-4 focus-visible:bg-paper-4 sm:text-[14px]",
          error
            ? "ring-2 ring-danger"
            : "focus-visible:ring-2 focus-visible:ring-brand",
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
          {textareaEl}
          {error && (
            <span className="text-[11px] text-danger mt-0.5">{error}</span>
          )}
        </div>
      );
    }

    return textareaEl;
  },
);

Textarea.displayName = "Textarea";
