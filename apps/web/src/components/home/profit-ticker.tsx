"use client";

import { Coins, TrendDown, TrendUp } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "framer-motion";
import { useTranslations } from "next-intl";
import { formatTibiaCurrency } from "@/lib/utils";

interface ProfitTickerProps {
  recentHunts: {
    id: string;
    characterName: string;
    huntName: string;
    profit: number;
    timeAgo: Date;
  }[];
  totalProfit: number;
}

export function ProfitTicker({ recentHunts, totalProfit }: ProfitTickerProps) {
  const t = useTranslations("Homepage.Bento.ProfitTicker");
  const shouldReduceMotion = useReducedMotion();
  // We duplicate the list to ensure seamless looping
  const tickerItems = shouldReduceMotion
    ? recentHunts
    : [...recentHunts, ...recentHunts];

  // If no hunts, don't render or render placeholder
  if (!recentHunts || recentHunts.length === 0) return null;

  return (
    <div className="w-full max-w-7xl mx-auto mt-8 mb-12">
      {/* Header / Stats */}
      <div className="flex flex-col md:flex-row items-center justify-between mb-6 px-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-success/10 rounded-lg text-success">
            <Coins className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-medium font-sans text-foreground">
              {t("title")}
            </h3>
            <p className="text-xs text-ink">{t("subtitle")}</p>
          </div>
        </div>

        <div className="mt-4 md:mt-0 bg-paper-2 border border-border-default rounded-md px-4 py-2 flex items-center gap-3">
          <span className="text-sm text-ink font-medium">
            {t("totalProfitLabel")}
          </span>
          <span className="text-lg font-black text-success font-mono tabular-nums">
            {t("gold", { amount: formatTibiaCurrency(totalProfit) })}
          </span>
        </div>
      </div>

      {/* Marquee Container */}
      <div className="relative w-full overflow-hidden bg-muted/20 border-y border-border/50 py-6">
        {/* Gradient Masks */}
        <div className="absolute left-0 top-0 bottom-0 w-32 bg-background z-10 pointer-events-none [mask-image:linear-gradient(to_right,white,transparent)]" />
        <div className="absolute right-0 top-0 bottom-0 w-32 bg-background z-10 pointer-events-none [mask-image:linear-gradient(to_left,white,transparent)]" />

        <div
          className={
            shouldReduceMotion
              ? "flex overflow-x-auto pb-2"
              : "flex overflow-hidden"
          }
        >
          <motion.div
            className="flex gap-6 pr-6"
            animate={shouldReduceMotion ? { x: 0 } : { x: ["0%", "-50%"] }}
            transition={
              shouldReduceMotion
                ? { duration: 0.1 }
                : { repeat: Infinity, ease: "linear", duration: 40 }
            }
            style={{ width: "fit-content" }}
          >
            {tickerItems.map((hunt, index) => (
              <div
                key={`${hunt.id}-${index}`}
                className="flex items-center gap-4 bg-background/80 border border-border/50 rounded-xl px-5 py-3 min-w-[280px] shrink-0 hover:border-primary/30 transition-colors duration-300"
              >
                <div
                  className={`p-2 rounded-xl ${hunt.profit >= 0 ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}
                >
                  {hunt.profit >= 0 ? (
                    <TrendUp size={18} weight="bold" />
                  ) : (
                    <TrendDown size={18} weight="bold" />
                  )}
                </div>

                <div className="flex flex-col">
                  <span className="font-bold text-sm text-foreground truncate max-w-[140px]">
                    {hunt.characterName}
                  </span>
                  <span className="text-xs text-ink truncate max-w-[140px] font-medium">
                    {hunt.huntName}
                  </span>
                </div>

                <div className="ml-auto flex flex-col items-end">
                  <span
                    className={`font-mono font-medium text-sm tabular-nums ${hunt.profit >= 0 ? "text-success" : "text-destructive"}`}
                  >
                    {hunt.profit > 0 ? "+" : ""}
                    {formatTibiaCurrency(hunt.profit)}
                  </span>
                  <span className="text-[10px] text-ink font-medium">
                    {new Date(hunt.timeAgo).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              </div>
            ))}
          </motion.div>
        </div>
      </div>
    </div>
  );
}
