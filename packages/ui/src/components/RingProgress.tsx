import type React from "react";
import { cn } from "../utils/cn";

export interface RingProgressProps {
  /** Progress between 0 and 1. Values outside the range are clamped. */
  value: number;
  size?: number;
  strokeWidth?: number;
  /** Arc colour. Defaults to the subtree accent (vocation or indigo). */
  color?: string;
  /** Track colour. Defaults to the soft token. */
  trackColor?: string;
  /** Accessible name announced with the progress value. */
  label?: string;
  className?: string;
  children?: React.ReactNode;
}

/** Circular progress, used for the level ring on the character page. */
export function RingProgress({
  value,
  size = 120,
  strokeWidth = 8,
  color = "var(--voc, var(--brand))",
  trackColor = "var(--paper-3)",
  label,
  className,
  children,
}: RingProgressProps) {
  const clamped = Math.min(Math.max(value, 0), 1);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <div
      className={cn(
        "relative inline-flex items-center justify-center",
        className,
      )}
      style={{ width: size, height: size }}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          style={{ stroke: trackColor }}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          className="tr-ring-draw"
          style={{
            // Read by the tr-ring-draw keyframe: the ring draws in on mount.
            ["--ring-c" as string]: `${circumference}px`,
            stroke: color,
            strokeDasharray: circumference,
            strokeDashoffset: circumference * (1 - clamped),
            transition: "stroke-dashoffset 600ms ease-out",
          }}
        />
      </svg>
      {children && (
        <div className="absolute inset-0 flex items-center justify-center">
          {children}
        </div>
      )}
    </div>
  );
}
