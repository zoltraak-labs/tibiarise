import type React from "react";
import { cn } from "../utils/cn";

export interface MetricBoxProps extends React.HTMLAttributes<HTMLDivElement> {
  label: string;
  value: React.ReactNode;
  delta?: string;
  deltaType?: "up" | "down" | "neutral";
}

export const MetricBox: React.FC<MetricBoxProps> = ({
  className,
  label,
  value,
  delta,
  deltaType = "neutral",
  ...props
}) => {
  const isUp = deltaType === "up";
  const isDown = deltaType === "down";

  return (
    <div
      className={cn(
        "bg-paper-2 border border-border-default rounded-md p-4 font-sans select-none",
        className,
      )}
      {...props}
    >
      {/* Label */}
      <div className="font-mono text-[10px] text-ink-3 tracking-[0.08em] uppercase mb-2">
        {label}
      </div>

      {/* Value */}
      <div className="text-[26px] font-light text-ink tracking-[-0.025em] line-height-1">
        {value}
      </div>

      {/* Delta */}
      {delta && (
        <div
          className={cn(
            "font-mono text-[11px] mt-1.5 flex items-center gap-1",
            isUp && "text-sage",
            isDown && "text-terra-text",
            deltaType === "neutral" && "text-ink-3",
          )}
        >
          <span>{isUp ? "↑" : isDown ? "↓" : "•"}</span>
          <span>{delta}</span>
        </div>
      )}
    </div>
  );
};
