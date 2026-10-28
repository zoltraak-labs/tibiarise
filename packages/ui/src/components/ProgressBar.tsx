import { cn } from "../utils/cn";

export interface ProgressBarProps {
  /** Progress between 0 and 1. Values outside the range are clamped. */
  value: number;
  /** Accessible name, e.g. "Faltam 33 levels". */
  label: string;
  /** Bar height in px (default 10). */
  height?: number;
  /** Fill colour. Defaults to the subtree accent (vocation or indigo). */
  color?: string;
  /** Track colour. Defaults to the soft token. */
  trackColor?: string;
  /**
   * Split the bar into N separate pills (e.g. 7 for "1 de 7 dias
   * seguidos"); `value` then fills whole segments.
   */
  segments?: number;
  className?: string;
}

/** Pill progress bar (spec §2.5), continuous or segmented. */
export function ProgressBar({
  value,
  label,
  height = 10,
  color = "var(--voc, var(--brand))",
  trackColor,
  segments,
  className,
}: ProgressBarProps) {
  const clamped = Math.min(Math.max(Number.isFinite(value) ? value : 0, 0), 1);
  const aria = {
    role: "progressbar" as const,
    "aria-label": label,
    "aria-valuemin": 0,
    "aria-valuemax": 100,
    "aria-valuenow": Math.round(clamped * 100),
  };

  if (segments && segments > 1) {
    const filled = Math.round(clamped * segments);
    return (
      <div
        {...aria}
        className={cn("grid gap-1", className)}
        style={{ gridTemplateColumns: `repeat(${segments}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: segments }, (_, index) => (
          <div
            key={index}
            className="rounded-full"
            style={{
              height: Math.min(height, 6),
              background:
                index < filled ? color : (trackColor ?? "var(--ink-4)"),
            }}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      {...aria}
      className={cn("w-full overflow-hidden rounded-full", className)}
      style={{ height, background: trackColor ?? "var(--paper-3)" }}
    >
      <div
        className="tr-fill-x h-full rounded-full transition-[width] duration-500 ease-out"
        style={{ width: `${clamped * 100}%`, background: color }}
      />
    </div>
  );
}
