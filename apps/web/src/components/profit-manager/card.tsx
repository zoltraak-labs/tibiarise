import { cn } from "@/lib/utils";
import { TrendUp, TrendDown } from "@phosphor-icons/react";
import { Card } from "@tibiarise/ui";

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
      ? isProfit ? "profit" : isLoss ? "loss" : "neutral"
      : variant;

  return (
    <Card radius="md" padding="md" className={cn(
      finalVariant === "profit" && "border-l-2 border-l-sage",
      finalVariant === "loss" && "border-l-2 border-l-destructive",
    )}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className={cn(
            "w-8 h-8 rounded-[var(--radius-sm)] flex items-center justify-center",
            finalVariant === "profit" && "bg-sage-light dark:bg-sage/10 text-sage",
            finalVariant === "loss" && "bg-destructive/10 text-destructive",
            finalVariant === "neutral" && "bg-muted/50 text-muted-foreground",
          )}>
            {icon}
          </div>
          <span className="text-[13px] font-medium text-foreground">{title}</span>
        </div>
        {finalVariant !== "neutral" && (
          <span className={cn(
            "font-mono text-[10px] flex items-center gap-1",
            finalVariant === "profit" && "text-sage",
            finalVariant === "loss" && "text-destructive",
          )}>
            {finalVariant === "profit" ? <TrendUp size={12} weight="bold" /> : <TrendDown size={12} weight="bold" />}
          </span>
        )}
      </div>
      <div className={cn(
        "font-mono text-[28px] font-medium tracking-[-0.02em] tabular-nums leading-none",
        finalVariant === "profit" && "text-sage",
        finalVariant === "loss" && "text-destructive",
        finalVariant === "neutral" && "text-foreground",
      )}>
        {rawLabel ?? (numericValue < 0 ? "-" : "") + new Intl.NumberFormat().format(Math.abs(numericValue))}
      </div>
      {note && (
        <p className="font-mono text-[11px] text-muted-foreground mt-2 truncate">{note}</p>
      )}
    </Card>
  );
};
