import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Uppercase mono eyebrow used on every metric card and table header. */
export function MetricLabel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "font-mono text-[11px] tracking-[0.10em] uppercase text-ink-3",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function SectionHeading({
  title,
  meta,
  className,
}: {
  title: string;
  meta?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-baseline justify-between gap-4 mb-3.5",
        className,
      )}
    >
      <h2 className="m-0 text-[15px] font-medium text-ink">{title}</h2>
      {meta ? (
        <span className="font-mono text-[11px] text-ink-3 text-right">
          {meta}
        </span>
      ) : null}
    </div>
  );
}

export function Panel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "bg-paper-2 border border-border rounded-md p-[18px]",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** The oversized lead figure of the hero row. */
export function HeroCard({
  label,
  value,
  footnote,
  footnoteTone = "muted",
}: {
  label: string;
  value: string;
  footnote?: string;
  footnoteTone?: "muted" | "positive";
}) {
  return (
    <div className="bg-paper-2 border border-border rounded-lg px-6 py-[22px]">
      <MetricLabel className="mb-3.5">{label}</MetricLabel>
      <div className="text-[clamp(40px,6vw,62px)] font-light tracking-[-0.04em] leading-[0.9] text-ink">
        {value}
      </div>
      {footnote ? (
        <div
          className={cn(
            "font-mono text-[12px] mt-3",
            footnoteTone === "positive" ? "text-sage" : "text-ink-3",
          )}
        >
          {footnote}
        </div>
      ) : null}
    </div>
  );
}

export function StatCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <div className="bg-paper-2 border border-border rounded-md px-5 py-[18px] flex flex-col justify-between gap-3">
      <MetricLabel>{label}</MetricLabel>
      {detail ? (
        <div className="text-[17px] font-medium tracking-[-0.01em] text-ink">
          {value}
          <span className="block font-mono text-[12px] font-normal text-ink-3 mt-1">
            {detail}
          </span>
        </div>
      ) : (
        <div className="text-[30px] font-medium tracking-[-0.03em] leading-none text-ink">
          {value}
        </div>
      )}
    </div>
  );
}

export function HeroGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid gap-3 my-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.15fr_1fr_1fr_1fr]">
      {children}
    </div>
  );
}

export function InitialAvatar({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "w-7 h-7 rounded-full bg-paper-2 border border-border-strong flex items-center justify-center font-mono text-[10px] text-ink-2",
        className,
      )}
      title={name}
    >
      {name.charAt(0).toUpperCase()}
    </div>
  );
}

/** Thin horizontal proportion bar used across hunt / member breakdowns. */
export function Meter({
  fraction,
  className,
  tone = "ink",
}: {
  fraction: number;
  className?: string;
  tone?: "ink" | "sage";
}) {
  const width = `${Math.round(Math.min(1, Math.max(0, fraction)) * 100)}%`;
  return (
    <div
      className={cn("h-1.5 bg-paper-3 rounded-full overflow-hidden", className)}
    >
      <div
        className={cn(
          "h-full rounded-full",
          tone === "sage" ? "bg-sage" : "bg-ink",
        )}
        style={{ width }}
      />
    </div>
  );
}

export function EmptyPanel({ children }: { children: ReactNode }) {
  return (
    <div className="py-8 px-4 border border-dashed border-border rounded-md bg-paper-2 text-center">
      <p className="font-mono text-[12px] text-ink-3">{children}</p>
    </div>
  );
}
