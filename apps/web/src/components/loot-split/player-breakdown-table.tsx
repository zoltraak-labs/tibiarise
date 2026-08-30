"use client";

import { Input } from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { PlayerData } from "@/services/loot-split/parse-players-data";
import { formatNumberToLocaleString } from "@/utils/format-number";
import { RemoveRestoreButton } from "./remove-restore-button";

interface PlayerBreakdownTableProps {
  activePlayers: PlayerData[];
  removedPlayers: PlayerData[];
  fairShare: number;
  expenses: Record<string, number>;
  onToggleRemove: (name: string) => void;
  onExpenseChange: (name: string, value: number) => void;
}

export function PlayerBreakdownTable({
  activePlayers,
  removedPlayers,
  fairShare,
  expenses,
  onToggleRemove,
  onExpenseChange,
}: PlayerBreakdownTableProps) {
  const locale = useLocale();
  const t = useTranslations("LootSplitPage.form.result.breakdown");

  function getInitials(name: string) {
    if (!name || !name.trim()) return "??";
    return name
      .split(" ")
      .filter((w) => w.length > 0)
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  }

  const renderRow = (
    p: PlayerData,
    isRemoved: boolean,
    _index: number,
    isLast: boolean,
  ) => {
    const balance = p.balance ?? 0;
    const diff = balance - fairShare;
    const isPos = diff > 1;
    const isNeg = diff < -1;

    return (
      <div
        key={p.name}
        role="row"
        className={cn(
          "grid grid-cols-[minmax(140px,1fr)_80px_80px_80px_90px_90px_100px_40px] items-center gap-2 px-[14px] py-[11px] transition-opacity duration-200",
          isRemoved && "opacity-40",
          !isLast && "border-b border-border",
        )}
      >
        {/* Player Name */}
        <div role="cell" className="flex items-center gap-2 min-w-0">
          <div
            className="w-6 h-6 rounded-full bg-sage-light border border-sage-mid/40 flex items-center justify-center font-mono text-[8px] font-medium text-sage flex-shrink-0"
            aria-hidden="true"
          >
            {getInitials(p.name)}
          </div>
          <div
            className={cn(
              "text-[12px] font-medium text-ink truncate",
              isRemoved && "line-through",
            )}
          >
            {p.name}
            {isRemoved && (
              <span className="sr-only"> (excluded from split)</span>
            )}
          </div>
        </div>

        {/* Loot */}
        <div
          role="cell"
          className="font-mono text-[11px] text-ink-2 text-right"
        >
          {formatNumberToLocaleString(p.loot ?? 0, locale)}
        </div>

        {/* Supplies */}
        <div
          role="cell"
          className="font-mono text-[11px] text-ink-2 text-right"
        >
          {formatNumberToLocaleString(p.supplies ?? 0, locale)}
        </div>

        {/* Balance */}
        <div
          role="cell"
          className="text-right font-mono text-[11px] font-medium text-ink tabular-nums"
        >
          {formatNumberToLocaleString(balance, locale)}
        </div>

        {/* Final Profit */}
        <div
          role="cell"
          className="text-right font-mono text-[11px] font-medium text-sage tabular-nums"
        >
          {isRemoved ? "—" : formatNumberToLocaleString(fairShare, locale)}
        </div>

        {/* Extra Expenses */}
        <div role="cell" className="relative justify-self-end w-[80px]">
          <label className="sr-only" htmlFor={`extra-expense-${p.name}`}>
            Extra expense for {p.name}
          </label>
          <Input
            id={`extra-expense-${p.name}`}
            type="number"
            min="0"
            value={
              expenses[p.name] !== undefined
                ? expenses[p.name] === 0
                  ? ""
                  : expenses[p.name]
                : ""
            }
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              onExpenseChange(p.name, Number.isNaN(val) ? 0 : Math.max(0, val));
            }}
            placeholder="0"
            className="w-full bg-paper border border-border rounded-[var(--radius-sm)] px-2 py-1 pr-6 font-mono text-[11px] text-ink outline-none focus:border-sage-mid/60 focus-visible:ring-2 focus-visible:ring-sage-light text-right [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          />
          <span className="absolute right-2 top-1/2 -translate-y-1/2 font-mono text-[9px] text-ink-4 pointer-events-none">
            gp
          </span>
        </div>

        {/* Adjustment Badge */}
        <div role="cell" className="text-right">
          {!isRemoved ? (
            <span
              className={cn(
                "font-mono text-[10px] font-medium px-2 py-0.5 rounded-full border",
                isPos && "text-terra bg-terra-light border-terra-light",
                isNeg && "text-sage bg-sage-light border-sage-light/30",
                !isPos && !isNeg && "text-ink-3 bg-paper-3 border-border",
              )}
            >
              {isPos
                ? `−${formatNumberToLocaleString(Math.abs(diff), locale)}`
                : isNeg
                  ? `+${formatNumberToLocaleString(Math.abs(diff), locale)}`
                  : "Even"}
            </span>
          ) : (
            <span className="font-mono text-[10px] font-medium px-2 py-0.5 rounded-full border text-ink-3 bg-paper-3 border-border">
              Excluded
            </span>
          )}
        </div>

        {/* Remove/Restore Button */}
        <div role="cell" className="flex justify-center">
          <RemoveRestoreButton
            removed={isRemoved}
            playerName={p.name}
            onClick={() => onToggleRemove(p.name)}
          />
        </div>
      </div>
    );
  };

  const totalRowsCount = activePlayers.length + removedPlayers.length;

  return (
    <div className="overflow-x-auto rounded-[var(--radius-sm)] border border-border bg-paper">
      <div role="table" aria-label="Player breakdown" className="min-w-[820px]">
        {/* Table Headers */}
        <div role="rowgroup">
          <div
            role="row"
            className="grid grid-cols-[minmax(140px,1fr)_80px_80px_80px_90px_90px_100px_40px] gap-2 border-b border-border bg-paper-3 px-[14px] py-[9px]"
          >
            {(
              [
                ["Player", "text-left"],
                ["Loot", "text-right"],
                ["Supplies", "text-right"],
                ["Balance", "text-right"],
                [t("finalProfit"), "text-right"],
                ["Extra Exp.", "text-right"],
                ["Adjustment", "text-right"],
                ["Actions", "text-center"],
              ] as [string, string][]
            ).map(([h, align], i) => (
              <div
                key={i}
                role="columnheader"
                className={cn(
                  "font-mono text-[9px] text-ink-4 uppercase tracking-[0.09em]",
                  align,
                  h === "Actions" && "sr-only",
                )}
              >
                {h}
              </div>
            ))}
          </div>
        </div>

        {/* Rows */}
        <div role="rowgroup">
          {/* Active Rows */}
          {activePlayers.map((p, idx) =>
            renderRow(p, false, idx, idx === totalRowsCount - 1),
          )}

          {/* Removed Rows */}
          {removedPlayers.map((p, idx) =>
            renderRow(
              p,
              true,
              idx,
              activePlayers.length + idx === totalRowsCount - 1,
            ),
          )}

          {totalRowsCount === 0 && (
            <div role="row">
              <div
                role="cell"
                className="text-center py-6 font-mono text-[11px] text-ink-4"
              >
                No players in session
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
