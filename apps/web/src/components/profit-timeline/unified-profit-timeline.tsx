"use client";

import {
  Pending,
  SegmentedControl,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { formatDuration } from "@/components/party/party-format";
import { CountUp } from "@/components/shared/count-up";
import {
  calculateUnifiedSummary,
  filterUnifiedEntries,
  groupEntriesByDay,
  type ProfitGranularity,
  type ProfitModality,
  type UnifiedProfitEntry,
} from "@/domains/profit/unified-profit";
import { Link } from "@/i18n/routing";
import { type AppLocale, formatGoldKk, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { UnifiedProfitResult } from "@/services/profit/get-unified-profit";
import { DailyProfitAccordion } from "./daily-profit-accordion";
import { HuntRow } from "./hunt-row";
import { ProfitTimelineChart } from "./profit-timeline-chart";

interface UnifiedProfitTimelineProps {
  data?: UnifiedProfitResult | null;
  isLoading?: boolean;
  onOpenAddSolo?: () => void;
  onEditSoloEntry?: (entry: UnifiedProfitEntry) => void;
  isPublicProfile?: boolean;
  className?: string;
}

export function UnifiedProfitTimeline({
  data,
  isLoading = false,
  onOpenAddSolo,
  onEditSoloEntry,
  isPublicProfile = false,
  className,
}: UnifiedProfitTimelineProps) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("Dashboard.ProfitManagerPage");

  const [granularity, setGranularity] = useState<ProfitGranularity>("day");
  const [modality, setModality] = useState<ProfitModality>("all");
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [selectedContext, setSelectedContext] = useState<string>("all");
  const [isPending, startTransition] = useTransition();

  const allEntries = useMemo(() => data?.entries ?? [], [data?.entries]);
  const baseSummary = data?.summary;

  // Filter entries according to active controls
  const filteredEntries = useMemo(() => {
    return filterUnifiedEntries(allEntries, {
      modality,
      context: selectedContext,
      month: selectedMonth,
    });
  }, [allEntries, modality, selectedContext, selectedMonth]);

  const activeDays = useMemo(
    () => groupEntriesByDay(filteredEntries),
    [filteredEntries],
  );

  const activeSummary = useMemo(
    () => calculateUnifiedSummary(filteredEntries),
    [filteredEntries],
  );

  // Month options
  const monthOptions = useMemo(
    () => baseSummary?.availableMonths ?? [],
    [baseSummary?.availableMonths],
  );

  // Context options based on modality
  const contextOptions = useMemo(() => {
    if (modality === "party") {
      return [
        {
          value: "all",
          label: `Party: Todas (${baseSummary?.partyBreakdown.length ?? 0})`,
        },
        ...(baseSummary?.partyBreakdown.map((p) => ({
          value: p.partyId,
          label: p.partyName,
        })) ?? []),
      ];
    }
    if (modality === "solo") {
      return [
        {
          value: "all",
          label: `Respawn: Todos (${baseSummary?.respawnBreakdown.length ?? 0})`,
        },
        ...(baseSummary?.respawnBreakdown.map((r) => ({
          value: r.name,
          label: r.name,
        })) ?? []),
      ];
    }
    return [{ value: "all", label: "Todas as origens" }];
  }, [modality, baseSummary]);

  const handleModalityChange = (newModality: ProfitModality) => {
    startTransition(() => {
      setModality(newModality);
      setSelectedContext("all");
    });
  };

  const handleGranularityChange = (newGranularity: ProfitGranularity) => {
    startTransition(() => {
      setGranularity(newGranularity);
    });
  };

  const handleMonthChange = (newMonth: string) => {
    startTransition(() => {
      setSelectedMonth(newMonth);
    });
  };

  const handleContextChange = (newContext: string) => {
    startTransition(() => {
      setSelectedContext(newContext);
    });
  };

  if (isLoading) {
    return <Skeleton className="h-[520px] w-full rounded-[32px]" />;
  }

  const isEmpty = allEntries.length === 0;
  const isFilteredEmpty = filteredEntries.length === 0;

  const modalityOptions = [
    { value: "all" as const, label: "Todos" },
    {
      value: "party" as const,
      label: (
        <span className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-brand" />
          Party
        </span>
      ),
    },
    {
      value: "solo" as const,
      label: (
        <span className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-[var(--voc,#4fd18b)]" />
          Solo
        </span>
      ),
    },
  ];

  const headlineValue = activeSummary.totalNetProfit;
  const isNegative = headlineValue < 0;

  const title = granularity === "day" ? "Lucro por dia" : "Lucro por hunt";
  const subtitle =
    modality === "party"
      ? "Apenas sessões e drops de Party · tua cota individual líquida"
      : modality === "solo"
        ? "Apenas hunts individuais · descontando Prey Wildcards e XP Boost"
        : "Das tuas hunts registradas · parte individual de party + solo";

  return (
    <section
      aria-labelledby="profit-timeline-heading"
      className={cn(
        "rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)] min-w-0",
        className,
      )}
    >
      {/* Card Header: Title + Granularity Toggle */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="profit-timeline-heading"
            className="font-display text-[24px] font-semibold tracking-[-0.015em] text-ink"
            style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
          >
            {title}
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-3">{subtitle}</p>
        </div>

        {/* Granularity Toggle */}
        <SegmentedControl<ProfitGranularity>
          aria-label="Agrupamento do lucro"
          tone="soft"
          size="sm"
          value={granularity}
          onValueChange={handleGranularityChange}
          options={[
            { value: "day", label: "Por dia" },
            { value: "hunt", label: "Por hunt" },
          ]}
        />
      </div>

      {/* Controls Row: Month Select + Modality SegmentedControl + Context Filter */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {/* Month Selector */}
        {monthOptions.length > 0 && (
          <Select value={selectedMonth} onValueChange={handleMonthChange}>
            <SelectTrigger
              aria-label="Período"
              size="sm"
              className="h-[38px] w-auto gap-2 rounded-full border-0 bg-paper-3 px-3.5 text-[13px] font-medium text-ink shadow-none"
            >
              <SelectValue placeholder="Período">
                {selectedMonth === "all"
                  ? "Todos os meses"
                  : (monthOptions.find((m) => m.key === selectedMonth)?.label ??
                    selectedMonth)}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os meses</SelectItem>
              {monthOptions.map((m) => (
                <SelectItem key={m.key} value={m.key}>
                  {m.label} ({m.count})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {/* Modality SegmentedControl */}
        <SegmentedControl<ProfitModality>
          aria-label="Modalidade de hunt"
          tone="soft"
          size="sm"
          value={modality}
          onValueChange={handleModalityChange}
          options={modalityOptions}
        />

        {/* Context Selector */}
        {contextOptions.length > 1 && (
          <div className="ml-auto">
            <Select value={selectedContext} onValueChange={handleContextChange}>
              <SelectTrigger
                aria-label="Filtro contextual"
                size="sm"
                className="h-[38px] w-auto gap-2 rounded-full border-0 bg-paper-3 px-3.5 text-[13px] font-medium text-ink shadow-none"
              >
                <SelectValue placeholder="Origem">
                  {contextOptions.find((c) => c.value === selectedContext)
                    ?.label ?? "Todas as origens"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {contextOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {/* Main Content Area */}
      {isEmpty || isFilteredEmpty ? (
        <div className="mt-5 flex flex-col items-center gap-3 rounded-[24px] bg-paper-3 p-7 text-center">
          <div className="flex size-12 items-center justify-center rounded-[16px] bg-gold-tint text-gold-text">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <circle cx="12" cy="12" r="8" />
              <path d="M12 8v8M9 10h4.5a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3H15" />
            </svg>
          </div>
          <h3
            className="font-display text-[22px] font-semibold text-ink"
            style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
          >
            {isEmpty
              ? "Nenhuma hunt registrada"
              : "Nenhuma hunt encontrada no filtro selecionado"}
          </h3>
          <p className="max-w-[420px] text-[13px] leading-relaxed text-ink-3">
            Quando tu registra uma hunt solo ou alguém da tua party cola o Party
            Hunt Analyser, a tua parte do lucro aparece aqui automaticamente.
          </p>

          {!isPublicProfile && (
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              {onOpenAddSolo && (
                <button
                  type="button"
                  onClick={onOpenAddSolo}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-brand px-4 text-[13px] font-semibold text-[#0d0e10] transition-[filter] hover:brightness-105"
                >
                  + Registrar hunt solo
                </button>
              )}
              <Link
                href="/dashboard/party"
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-paper-2 px-4 text-[13px] font-medium text-ink shadow-[var(--shadow)] transition-colors hover:bg-paper-3"
              >
                Vincular a uma Party
              </Link>
            </div>
          )}
        </div>
      ) : (
        <Pending pending={isPending} label="Atualizando lucro...">
          {/* Hero KPI Block */}
          <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
            <div className="w-full">
              <div className="flex flex-wrap items-baseline gap-2">
                <span
                  className={cn(
                    "font-display text-[42px] font-semibold leading-[1.05] tracking-[-0.02em] [font-variant-numeric:lining-nums]",
                    isNegative
                      ? "text-danger"
                      : modality === "party"
                        ? "text-brand-text"
                        : "text-[var(--voc-text,#7fe3ac)]",
                  )}
                  style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
                >
                  <CountUp
                    value={headlineValue}
                    format={(val) => {
                      const prefix = val > 0 ? "+" : "";
                      return `${prefix}${formatGoldKk(val, locale)}`;
                    }}
                  />
                </span>
                <span className="text-[15px] font-medium text-ink-3">
                  gp{" "}
                  {selectedMonth !== "all"
                    ? `· ${monthOptions.find((m) => m.key === selectedMonth)?.label ?? ""}`
                    : "líquidos"}
                </span>
              </div>

              {/* Sub-breakdown */}
              <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[12px] text-ink-3 [font-variant-numeric:tabular-nums]">
                {modality === "all" && (
                  <>
                    <span className="inline-flex items-center gap-1 text-ink">
                      <span className="size-1.5 rounded-full bg-brand" />
                      Party:{" "}
                      <strong>
                        {activeSummary.partyNetProfit > 0 ? "+" : ""}
                        {formatGoldKk(activeSummary.partyNetProfit, locale)}
                      </strong>{" "}
                      ({activeSummary.partyHunts} hunts ·{" "}
                      {activeSummary.partyBreakdown.length} times)
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-ink">
                      <span className="size-1.5 rounded-full bg-[var(--voc,#4fd18b)]" />
                      Solo:{" "}
                      <strong>
                        {activeSummary.soloNetProfit > 0 ? "+" : ""}
                        {formatGoldKk(activeSummary.soloNetProfit, locale)}
                      </strong>{" "}
                      ({activeSummary.soloHunts} hunts)
                    </span>
                    <span>·</span>
                    <span>
                      {formatNumber(activeSummary.totalNetProfit, locale)} gp
                      líquidos
                    </span>
                  </>
                )}

                {modality === "party" &&
                  activeSummary.partyBreakdown.map((p, idx) => (
                    <span
                      key={p.partyId}
                      className="inline-flex items-center gap-1 text-ink"
                    >
                      {idx > 0 && <span className="text-ink-3 mr-1">·</span>}
                      <span className="size-1.5 rounded-full bg-brand" />
                      {p.partyName}:{" "}
                      <strong>
                        {p.netProfit > 0 ? "+" : ""}
                        {formatGoldKk(p.netProfit, locale)}
                      </strong>{" "}
                      ({p.huntCount} hunts
                      {p.dropCount > 0 ? ` + ${p.dropCount} drop` : ""})
                    </span>
                  ))}

                {modality === "solo" && (
                  <>
                    <span className="text-ink">
                      Bruto:{" "}
                      <strong>
                        +{formatGoldKk(activeSummary.grossProfit, locale)}
                      </strong>
                    </span>
                    <span>·</span>
                    {activeSummary.preyAndBoostsCost > 0 && (
                      <>
                        <span className="text-danger">
                          Prey & Boosts:{" "}
                          <strong>
                            −
                            {formatGoldKk(
                              activeSummary.preyAndBoostsCost,
                              locale,
                            )}
                          </strong>
                        </span>
                        <span>·</span>
                      </>
                    )}
                    <span>
                      {activeSummary.soloHunts} hunts ·{" "}
                      {formatDuration(activeSummary.totalDurationMinutes)}
                    </span>
                  </>
                )}
              </div>

              {/* Proportional Split Bar Track */}
              <div
                role="region"
                aria-label="Proporção Party vs Solo"
                className="mt-2.5 flex h-[5px] w-full gap-0.5 overflow-hidden rounded-full bg-paper-3"
              >
                {activeSummary.partySharePct > 0 && (
                  <div
                    className="h-full rounded-full bg-brand transition-all duration-300"
                    style={{ width: `${activeSummary.partySharePct}%` }}
                  />
                )}
                {activeSummary.soloSharePct > 0 && (
                  <div
                    className="h-full rounded-full bg-[var(--voc,#4fd18b)] transition-all duration-300"
                    style={{ width: `${activeSummary.soloSharePct}%` }}
                  />
                )}
              </div>
            </div>
          </div>

          {/* Timeline Chart */}
          <ProfitTimelineChart
            days={activeDays}
            entries={filteredEntries}
            modality={modality}
            granularity={granularity}
          />

          {/* Feed / Hunt List */}
          <div className="mt-4">
            {granularity === "day" ? (
              <DailyProfitAccordion
                days={activeDays}
                onSelectSolo={onEditSoloEntry}
                isPublicProfile={isPublicProfile}
              />
            ) : (
              <div className="flex flex-col gap-1.5">
                {filteredEntries.map((entry) => (
                  <HuntRow
                    key={entry.id}
                    entry={entry}
                    onSelectSolo={onEditSoloEntry}
                    isPublicProfile={isPublicProfile}
                  />
                ))}
              </div>
            )}
          </div>
        </Pending>
      )}
    </section>
  );
}
