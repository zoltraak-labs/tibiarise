"use client";

import { Chip } from "@tibiarise/ui";
import { useLocale } from "next-intl";
import { formatDuration } from "@/components/party/party-format";
import type { UnifiedProfitEntry } from "@/domains/profit/unified-profit";
import { Link } from "@/i18n/routing";
import { type AppLocale, formatGoldKk } from "@/lib/format";
import { cn } from "@/lib/utils";

interface HuntRowProps {
  entry: UnifiedProfitEntry;
  onSelectSolo?: (entry: UnifiedProfitEntry) => void;
  isPublicProfile?: boolean;
}

export function HuntRow({
  entry,
  onSelectSolo,
  isPublicProfile = false,
}: HuntRowProps) {
  const locale = useLocale() as AppLocale;

  const isParty = entry.type === "party";
  const isDrop = entry.type === "drop";
  const isSolo = entry.type === "solo";
  const isWaste = entry.netProfit < 0;

  // The public party page only exists for public parties (the server sends no
  // slug otherwise). The owner goes to the member page, on this hunt's split.
  const partyQuery = isDrop ? "tab=drops" : `tab=balance&hunt=${entry.id}`;
  const partyHref = isPublicProfile
    ? entry.meta.partySlug
      ? `/party/${entry.meta.partySlug}`
      : null
    : entry.meta.partyId
      ? `/dashboard/party/${entry.meta.partyId}?${partyQuery}`
      : "/dashboard/party";

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[16px] bg-paper-2 p-3 sm:px-3.5 sm:py-3 transition-colors hover:bg-paper-3/50">
      {/* Left: Chip + Info */}
      <div className="flex min-w-0 flex-[1_1_220px] items-center gap-2.5">
        {isParty && (
          <Chip tone="brand" size="sm" className="shrink-0 font-medium">
            Party · {entry.meta.partyName ?? "Team"}
          </Chip>
        )}
        {isDrop && (
          <Chip tone="gold" size="sm" className="shrink-0 font-medium">
            Drop · {entry.meta.itemName ?? "Item"}
          </Chip>
        )}
        {isSolo && (
          <Chip
            tone={isWaste ? "danger" : "accent"}
            size="sm"
            className="shrink-0 font-medium"
          >
            {isWaste ? "Solo · Waste" : "Solo"}
          </Chip>
        )}

        <div className="min-w-0 flex-1">
          <div className="truncate text-[14px] font-semibold text-ink">
            {entry.huntName}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] text-ink-3">
            {entry.huntDuration > 0 && (
              <>
                <span>{formatDuration(entry.huntDuration)}</span>
                <span>·</span>
              </>
            )}

            {isParty && (
              <>
                <span>
                  Total time:{" "}
                  {entry.meta.totalTeamBalance !== undefined
                    ? formatGoldKk(entry.meta.totalTeamBalance, locale)
                    : "—"}
                </span>
                <span>·</span>
                <span>Divisão {entry.meta.shareFraction ?? "igualitária"}</span>
              </>
            )}

            {isSolo && (
              <>
                <span>Bruto: {formatGoldKk(entry.grossProfit, locale)}</span>
                {(entry.meta.preyCardsUsed || 0) +
                  (entry.meta.boostsValue || 0) >
                  0 && (
                  <>
                    <span>·</span>
                    <span className="text-danger">
                      Prey & Boost: −
                      {formatGoldKk(
                        (entry.meta.preyCardsUsed || 0) +
                          (entry.meta.boostsValue || 0),
                        locale,
                      )}
                    </span>
                  </>
                )}
              </>
            )}

            {isDrop && (
              <span>
                Valor total:{" "}
                {entry.meta.totalValue
                  ? formatGoldKk(entry.meta.totalValue, locale)
                  : "—"}{" "}
                ({entry.meta.memberCount ?? 1} membros)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Right: Net Value + Link */}
      <div className="ml-auto flex items-center gap-3.5 text-right [font-variant-numeric:tabular-nums]">
        <div className="flex flex-col items-end">
          <span
            className={cn(
              "text-[14px] font-semibold",
              isWaste
                ? "text-danger"
                : isParty
                  ? "text-brand-text"
                  : "text-[var(--voc-text,#7fe3ac)]",
            )}
          >
            {entry.netProfit > 0 ? "+" : ""}
            {formatGoldKk(entry.netProfit, locale)}
          </span>
          <span className="font-mono text-[11px] text-ink-3">
            {isDrop
              ? "cota individual"
              : entry.hourlyRate !== 0
                ? `${entry.hourlyRate > 0 ? "+" : ""}${formatGoldKk(entry.hourlyRate, locale)}/h`
                : isParty
                  ? "tua parte"
                  : "líquido"}
          </span>
        </div>

        {/* Action Link */}
        {(isParty || isDrop) && partyHref ? (
          <Link
            href={partyHref}
            className="inline-flex h-8 items-center justify-center rounded-full bg-paper-3 px-3 text-[12px] font-medium text-ink-2 transition-colors hover:bg-paper-4 hover:text-ink"
          >
            {isParty ? "Split →" : "Party →"}
          </Link>
        ) : isSolo && onSelectSolo && !isPublicProfile ? (
          <button
            type="button"
            onClick={() => onSelectSolo(entry)}
            className="inline-flex h-8 cursor-pointer items-center justify-center rounded-full bg-paper-3 px-3 text-[12px] font-medium text-ink-2 transition-colors hover:bg-paper-4 hover:text-ink"
          >
            Detalhe
          </button>
        ) : null}
      </div>
    </div>
  );
}
