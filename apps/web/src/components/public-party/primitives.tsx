import { EmptyState, KpiCard, ProgressBar } from "@tibiarise/ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Big surface card, the same shape as the account party panel. */
export const CARD =
  "rounded-[32px] bg-paper-2 p-5 shadow-[var(--shadow)] sm:p-6";

/** Card title with an optional context line on the right. */
export function SectionHeading({
  id,
  title,
  meta,
  className,
}: {
  id?: string;
  title: string;
  meta?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1",
        className,
      )}
    >
      <h2
        id={id}
        className="m-0 text-[18px] font-semibold tracking-[-0.02em] text-ink"
      >
        {title}
      </h2>
      {meta ? <span className="text-[13px] text-ink-2">{meta}</span> : null}
    </div>
  );
}

/** Surface card section labelled by its heading. */
export function Panel({
  children,
  className,
  labelledBy,
}: {
  children: ReactNode;
  className?: string;
  labelledBy?: string;
}) {
  return (
    <section aria-labelledby={labelledBy} className={cn(CARD, className)}>
      {children}
    </section>
  );
}

export function KpiGrid({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4"
    >
      {children}
    </section>
  );
}

/** KPI with the unit split off the formatted value ("1,09 bi" → "1,09" + "bi"). */
export function Kpi({
  label,
  value,
  unit,
  detail,
  note,
  accent = false,
}: {
  label: string;
  value: string;
  unit?: string;
  /** Full value under the number, in mono ("1.091.449.230"). */
  detail?: string;
  /** Plain-text context under the number, in Geist. */
  note?: string;
  accent?: boolean;
}) {
  return (
    <KpiCard
      label={label}
      value={value}
      unit={unit || undefined}
      detail={
        note ? (
          <span className="font-sans text-[13px] text-ink-2">{note}</span>
        ) : (
          detail
        )
      }
      size="sm"
      className={cn(accent && "[&_.font-display]:text-brand-text")}
    />
  );
}

/** Pill proportion bar in the brand colour. */
export function Meter({
  fraction,
  label,
  className,
  height = 8,
  trackColor = "var(--paper-3)",
}: {
  fraction: number;
  label: string;
  className?: string;
  height?: number;
  trackColor?: string;
}) {
  return (
    <ProgressBar
      value={fraction}
      label={label}
      height={height}
      color="var(--brand)"
      trackColor={trackColor}
      className={className}
    />
  );
}

export function EmptyPanel({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return <EmptyState title={title} description={description} />;
}
