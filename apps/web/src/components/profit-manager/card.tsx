import { TrendDown, TrendUp } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

interface ProfitManagerCardProps {
  title: string;
  icon?: React.ReactNode;
  highlight: string;
  rawLabel?: string;
  note?: string;
  variant?: "profit" | "loss" | "neutral";
}

export const ProfitManagerCard = ({
  title,
  icon,
  highlight,
  rawLabel,
  note,
  variant = "neutral",
}: ProfitManagerCardProps) => {
  const numericValue = Number(highlight);
  const isProfit = numericValue > 0;
  const isLoss = numericValue < 0;

  const finalVariant =
    variant === "neutral"
      ? isProfit
        ? "profit"
        : isLoss
          ? "loss"
          : "neutral"
      : variant;

  return (
    <div className="bg-paper-2 border border-border rounded-md p-[18px_20px]">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div
            className={cn(
              "w-8 h-8 rounded-sm flex items-center justify-center",
              finalVariant === "profit" && "bg-sage-light text-sage",
              finalVariant === "loss" && "bg-terra/10 text-terra-text",
              finalVariant === "neutral" &&
                "bg-paper-3 border border-border text-ink-3",
            )}
          >
            {icon}
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-3">
            {title}
          </span>
        </div>
        {finalVariant !== "neutral" && (
          <span
            className={cn(
              "font-mono text-[10px] flex items-center gap-1",
              finalVariant === "profit" && "text-sage",
              finalVariant === "loss" && "text-terra-text",
            )}
          >
            {finalVariant === "profit" ? (
              <TrendUp size={12} weight="bold" />
            ) : (
              <TrendDown size={12} weight="bold" />
            )}
          </span>
        )}
      </div>
      <div
        className={cn(
          "font-sans text-[28px] font-light tracking-[-0.04em] leading-none",
          finalVariant === "profit" && "text-sage",
          finalVariant === "loss" && "text-terra-text",
          finalVariant === "neutral" && "text-ink",
        )}
      >
        {rawLabel ??
          (numericValue < 0 ? "-" : "") +
            new Intl.NumberFormat().format(Math.abs(numericValue))}
      </div>
      {note && (
        <p className="font-mono text-[11px] text-ink-3 mt-2 truncate">{note}</p>
      )}
    </div>
  );
};
