import type * as React from "react";
import { cn } from "../utils/cn";

export interface PartnerSlotProps {
  /** Disclosure label, shown in caps ("Parceiro" / "Partner"). */
  label: string;
  /** Partner name. Omit for the empty slot that invites new partners. */
  name?: React.ReactNode;
  /** Short message from the partner, or the invitation text when empty. */
  description: React.ReactNode;
  /** Partner logo (an <img>), shown only when there is a partner. */
  logo?: React.ReactNode;
  /**
   * Call to action: "Visitar ↗" for a partner (use rel="sponsored noopener"
   * on external links) or "Seja parceiro" for the empty slot.
   */
  action?: React.ReactNode;
  /**
   * "slot" is the discreet dashed card used on pages; "preview" is the soft
   * block used to show partners how the card looks.
   */
  variant?: "slot" | "preview";
  className?: string;
}

/**
 * Discreet partner card (spec §2.5): dashed border and a "PARCEIRO" label.
 * Use at most one per page.
 */
export function PartnerSlot({
  label,
  name,
  description,
  logo,
  action,
  variant = "slot",
  className,
}: PartnerSlotProps) {
  const labelPill = (
    <span className="inline-flex w-fit rounded-full bg-paper-3 px-2 py-[3px] text-[11px] uppercase tracking-[0.08em] text-ink-2">
      {label}
    </span>
  );

  return (
    <section
      aria-label={label}
      className={cn(
        "flex flex-wrap items-center gap-4 rounded-[24px]",
        variant === "slot"
          ? "border-[1.5px] border-dashed border-ink-4 px-[22px] py-[18px]"
          : "bg-paper-3 px-5 py-[18px]",
        className,
      )}
    >
      {name ? (
        <>
          {logo && (
            <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[14px]">
              {logo}
            </span>
          )}
          <span className="flex min-w-[180px] flex-1 flex-col">
            <span className="text-[11px] uppercase tracking-[0.08em] text-ink-2">
              {label}
            </span>
            <span className="font-semibold text-ink">{name}</span>
            <span className="text-[13px] text-ink-2">{description}</span>
          </span>
        </>
      ) : (
        <>
          {labelPill}
          <span className="min-w-[200px] flex-1 text-sm text-ink-2">
            {description}
          </span>
        </>
      )}
      {action && (
        <span className="shrink-0 text-[13px] text-ink">{action}</span>
      )}
    </section>
  );
}
