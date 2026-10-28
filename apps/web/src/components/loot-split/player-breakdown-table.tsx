"use client";

import {
  Chip,
  SoftTable,
  SoftTableBody,
  SoftTableCell,
  SoftTableHead,
  SoftTableHeaderCell,
  SoftTableRow,
} from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { type AppLocale, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PlayerData } from "@/services/loot-split/parse-players-data";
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
  const locale = useLocale() as AppLocale;
  const t = useTranslations("LootSplitPage.form.result.breakdown");
  const rows = [
    ...activePlayers.map((p) => ({ p, removed: false })),
    ...removedPlayers.map((p) => ({ p, removed: true })),
  ];

  if (rows.length === 0) {
    return (
      <p className="rounded-[16px] bg-paper-3 px-4 py-6 text-center text-[14px] text-ink-2">
        {t("empty")}
      </p>
    );
  }

  return (
    <SoftTable aria-label={t("tableLabel")} minWidth={760}>
      <SoftTableHead>
        <tr>
          <SoftTableHeaderCell>{t("player")}</SoftTableHeaderCell>
          <SoftTableHeaderCell align="right">{t("loot")}</SoftTableHeaderCell>
          <SoftTableHeaderCell align="right">
            {t("supplies")}
          </SoftTableHeaderCell>
          <SoftTableHeaderCell align="right">
            {t("balance")}
          </SoftTableHeaderCell>
          <SoftTableHeaderCell align="right">
            {t("finalProfit")}
          </SoftTableHeaderCell>
          <SoftTableHeaderCell align="right">
            {t("extraExpense")}
          </SoftTableHeaderCell>
          <SoftTableHeaderCell align="right">
            {t("adjustment")}
          </SoftTableHeaderCell>
          <SoftTableHeaderCell>
            <span className="sr-only">{t("actions")}</span>
          </SoftTableHeaderCell>
        </tr>
      </SoftTableHead>
      <SoftTableBody>
        {rows.map(({ p, removed }) => {
          const balance = p.balance ?? 0;
          const diff = balance - fairShare;
          const pays = diff > 1;
          const receives = diff < -1;
          const inputId = `extra-expense-${p.name}`;

          return (
            <SoftTableRow key={p.name} className={cn(removed && "opacity-60")}>
              <SoftTableCell className="font-medium">
                <span className={cn(removed && "line-through")}>{p.name}</span>
              </SoftTableCell>
              <SoftTableCell align="right" className="text-ink-2">
                {formatNumber(p.loot ?? 0, locale)}
              </SoftTableCell>
              <SoftTableCell align="right" className="text-ink-2">
                {formatNumber(p.supplies ?? 0, locale)}
              </SoftTableCell>
              <SoftTableCell align="right" className="font-medium">
                {formatNumber(balance, locale)}
              </SoftTableCell>
              <SoftTableCell
                align="right"
                className="font-medium text-brand-text"
              >
                {removed ? "—" : formatNumber(fairShare, locale)}
              </SoftTableCell>
              <SoftTableCell align="right">
                <label className="sr-only" htmlFor={inputId}>
                  {t("extraExpenseFor", { name: p.name })}
                </label>
                <span className="relative inline-flex">
                  <input
                    id={inputId}
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={expenses[p.name] ? expenses[p.name] : ""}
                    onChange={(e) => {
                      const val = Number.parseInt(e.target.value, 10);
                      onExpenseChange(
                        p.name,
                        Number.isNaN(val) ? 0 : Math.max(0, val),
                      );
                    }}
                    placeholder="0"
                    className="h-11 w-28 rounded-full bg-paper-2 pr-9 pl-4 text-right font-mono text-[13px] text-ink outline-none focus-visible:outline-2 focus-visible:outline-[var(--brand)] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 font-mono text-[11px] text-ink-2"
                  >
                    gp
                  </span>
                </span>
              </SoftTableCell>
              <SoftTableCell align="right">
                {removed ? (
                  <Chip tone="muted" size="sm">
                    {t("excluded")}
                  </Chip>
                ) : pays ? (
                  <Chip tone="danger" size="sm">
                    {t("pays", {
                      amount: formatNumber(Math.abs(diff), locale),
                    })}
                  </Chip>
                ) : receives ? (
                  <Chip tone="brand" size="sm">
                    {t("receives", {
                      amount: formatNumber(Math.abs(diff), locale),
                    })}
                  </Chip>
                ) : (
                  <Chip tone="muted" size="sm">
                    {t("even")}
                  </Chip>
                )}
              </SoftTableCell>
              <SoftTableCell align="center" className="py-1">
                <RemoveRestoreButton
                  removed={removed}
                  playerName={p.name}
                  onClick={() => onToggleRemove(p.name)}
                />
              </SoftTableCell>
            </SoftTableRow>
          );
        })}
      </SoftTableBody>
    </SoftTable>
  );
}
