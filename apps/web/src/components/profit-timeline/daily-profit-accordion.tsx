"use client";

import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { Chip } from "@tibiarise/ui";
import { useLocale } from "next-intl";
import { useState } from "react";
import { formatDuration } from "@/components/party/party-format";
import type {
  UnifiedProfitDay,
  UnifiedProfitEntry,
} from "@/domains/profit/unified-profit";
import { type AppLocale, formatGoldKk } from "@/lib/format";
import { cn } from "@/lib/utils";
import { HuntRow } from "./hunt-row";

interface DailyProfitAccordionProps {
  days: UnifiedProfitDay[];
  onSelectSolo?: (entry: UnifiedProfitEntry) => void;
  isPublicProfile?: boolean;
}

export function DailyProfitAccordion({
  days,
  onSelectSolo,
  isPublicProfile = false,
}: DailyProfitAccordionProps) {
  const locale = useLocale() as AppLocale;
  // Default to keeping the newest day expanded
  const [openDays, setOpenDays] = useState<Record<string, boolean>>(() => {
    if (days.length === 0) return {};
    return { [days[0].dateKey]: true };
  });

  const toggleDay = (dateKey: string) => {
    setOpenDays((prev) => ({
      ...prev,
      [dateKey]: !prev[dateKey],
    }));
  };

  return (
    <div className="flex flex-col gap-2.5">
      {days.map((day) => {
        const isOpen = openDays[day.dateKey] ?? false;
        const huntCount = day.partyCount + day.soloCount;
        const isWaste = day.totalNetProfit < 0;

        return (
          <div
            key={day.dateKey}
            data-open={isOpen ? "true" : "false"}
            className={cn(
              "overflow-hidden rounded-[22px] bg-paper-3 transition-shadow duration-150",
              isOpen && "shadow-[0_0_0_1px_var(--border-strong)]",
            )}
          >
            {/* Day Header Trigger */}
            <button
              type="button"
              onClick={() => toggleDay(day.dateKey)}
              aria-expanded={isOpen}
              className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 p-3.5 sm:px-4 text-left transition-colors hover:bg-white/[0.02]"
            >
              {/* Left: Date + Chips */}
              <div className="flex min-w-[170px] flex-wrap items-center gap-2">
                <span className="text-[14px] font-semibold text-ink [font-variant-numeric:tabular-nums]">
                  {day.dateLabel}
                  {huntCount > 0 &&
                    ` · ${huntCount} ${huntCount === 1 ? "hunt" : "hunts"}`}
                </span>

                {day.partyCount > 0 && (
                  <Chip tone="brand" size="sm" className="font-medium">
                    {day.partyCount} Party
                  </Chip>
                )}
                {day.soloCount > 0 && (
                  <Chip tone="accent" size="sm" className="font-medium">
                    {day.soloCount} Solo
                  </Chip>
                )}
                {day.dropCount > 0 && (
                  <Chip tone="gold" size="sm" className="font-medium">
                    {day.dropCount} Drop
                  </Chip>
                )}
              </div>

              {/* Right: Metrics Grid + Caret */}
              <div className="ml-auto flex items-center gap-4 sm:gap-6 [font-variant-numeric:tabular-nums]">
                <div className="flex flex-col text-right">
                  <span className="text-[11px] text-ink-3">Lucro líquido</span>
                  <span
                    className={cn(
                      "text-[14px] font-semibold",
                      isWaste
                        ? "text-danger"
                        : day.partyCount > 0 && day.soloCount === 0
                          ? "text-brand-text"
                          : "text-[var(--voc-text,#7fe3ac)]",
                    )}
                  >
                    {day.totalNetProfit > 0 ? "+" : ""}
                    {formatGoldKk(day.totalNetProfit, locale)}
                  </span>
                </div>

                <div className="hidden sm:flex flex-col text-right">
                  <span className="text-[11px] text-ink-3">Lucro/hora</span>
                  <span className="text-[14px] font-medium text-ink">
                    {day.hourlyRate !== 0
                      ? `${day.hourlyRate > 0 ? "+" : ""}${formatGoldKk(day.hourlyRate, locale)}/h`
                      : "—"}
                  </span>
                </div>

                <div className="hidden min-[480px]:flex flex-col text-right">
                  <span className="text-[11px] text-ink-3">Tempo de hunt</span>
                  <span className="text-[14px] font-medium text-ink">
                    {day.totalDurationMinutes > 0
                      ? formatDuration(day.totalDurationMinutes)
                      : "—"}
                  </span>
                </div>

                <CaretDownIcon
                  aria-hidden="true"
                  className={cn(
                    "size-4 shrink-0 text-ink-3 transition-transform duration-200",
                    isOpen && "rotate-180 text-ink",
                  )}
                />
              </div>
            </button>

            {/* Expanded Hunts */}
            {isOpen && (
              <div className="flex flex-col gap-1.5 p-3 pt-0 sm:px-3 sm:pb-3">
                {day.entries.map((entry) => (
                  <HuntRow
                    key={entry.id}
                    entry={entry}
                    onSelectSolo={onSelectSolo}
                    isPublicProfile={isPublicProfile}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
