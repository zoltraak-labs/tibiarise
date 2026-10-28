import type * as React from "react";
import { cn } from "../utils/cn";

export interface EmptyStateProps {
  title: React.ReactNode;
  /** What is missing and why. */
  description?: React.ReactNode;
  /**
   * Numbered steps that teach the next move ("Cole o Session Analyzer",
   * "Clique em Salvar"). An empty state always says what to do next, so
   * pass steps, an action, or both.
   */
  steps?: React.ReactNode[];
  /** Primary call to action (a Button or link). */
  action?: React.ReactNode;
  /** Secondary action, rendered next to the primary one. */
  secondaryAction?: React.ReactNode;
  /** Decorative icon or badge shown above the title. */
  icon?: React.ReactNode;
  /** "soft" for use inside surface cards, "surface" on the page background. */
  tone?: "soft" | "surface";
  align?: "center" | "start";
  className?: string;
}

/** Empty state that teaches the next step (spec §2.5). */
export function EmptyState({
  title,
  description,
  steps,
  action,
  secondaryAction,
  icon,
  tone = "soft",
  align = "center",
  className,
}: EmptyStateProps) {
  const centered = align === "center";
  return (
    <div
      className={cn(
        "flex flex-col gap-4 rounded-[24px] p-6 sm:p-8",
        tone === "soft" ? "bg-paper-3" : "bg-paper-2 shadow-[var(--shadow)]",
        centered ? "items-center text-center" : "items-start text-left",
        className,
      )}
    >
      {icon && (
        <div aria-hidden="true" className="text-ink-2">
          {icon}
        </div>
      )}
      <div
        className={cn(
          "flex max-w-md flex-col gap-1.5",
          centered && "items-center",
        )}
      >
        <p className="text-lg font-semibold tracking-[-0.02em] text-ink">
          {title}
        </p>
        {description && <p className="text-sm text-ink-2">{description}</p>}
      </div>
      {steps && steps.length > 0 && (
        <ol className="flex max-w-md flex-col gap-2.5 text-left">
          {steps.map((step, index) => (
            <li key={index} className="flex items-start gap-3 text-sm text-ink">
              <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-tint font-mono text-xs font-medium text-brand-text">
                {index + 1}
              </span>
              <span className="pt-0.5">{step}</span>
            </li>
          ))}
        </ol>
      )}
      {(action || secondaryAction) && (
        <div
          className={cn("flex flex-wrap gap-2", centered && "justify-center")}
        >
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}
