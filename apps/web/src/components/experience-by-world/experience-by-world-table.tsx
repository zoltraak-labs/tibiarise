"use client";
import { ArrowsDownUp, MagnifyingGlass } from "@phosphor-icons/react";
import {
  type ColumnDef,
  type ColumnFiltersState,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from "@tanstack/react-table";
import {
  Button,
  Card,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  VocationAvatar,
} from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Link } from "@/i18n/routing";
import type { PlayerExperienceByWorld } from "@/models/experience-by-world.model";
import { useGetExperienceByWorld } from "@/queries/experience-by-world.queries";
import { formatNumberToLocale } from "@/utils/format-number";
import { DataTable } from "../general/data-table";

const getVocationLabel = (vocation: string) => {
  const v = vocation.toLowerCase();
  if (v.includes("knight")) return "Knight";
  if (v.includes("paladin")) return "Paladin";
  if (v.includes("sorcerer")) return "Sorcerer";
  if (v.includes("druid")) return "Druid";
  if (v.includes("monk")) return "Monk";
  return vocation;
};

export const ExperienceByWorldTable = () => {
  const t = useTranslations("ExperienceByWorldPage");
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const { data, isLoading } = useGetExperienceByWorld();
  const [vocationFilter, setVocationFilter] = useState("all");
  const vocationOptions = [
    "all",
    "knight",
    "paladin",
    "sorcerer",
    "druid",
    "monk",
  ];
  const filteredRows = (data?.topGainers ?? []).filter(
    (row) =>
      vocationFilter === "all" ||
      getVocationLabel(row.vocation).toLowerCase() === vocationFilter,
  );

  const columns: ColumnDef<PlayerExperienceByWorld>[] = [
    {
      accessorKey: "rank",
      header: () => (
        <span className="font-mono text-[10px] uppercase tracking-[0.07em] text-ink-3 font-medium pl-2">
          {t("table.headers.rank")}
        </span>
      ),
      cell: ({ row }) => (
        <span
          className={`font-mono text-[12px] pl-2 ${row.index < 3 ? "text-sage font-medium" : "text-ink-4"}`}
        >
          {row.index + 1}
        </span>
      ),
    },
    {
      accessorKey: "characterName",
      header: ({ column }) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          className="font-mono text-[10px] uppercase tracking-[0.07em] text-ink-3 font-medium h-auto p-0 hover:text-ink hover:bg-transparent"
        >
          {t("table.headers.name")} <ArrowsDownUp className="ml-1.5 h-3 w-3" />
        </Button>
      ),
      cell: ({ row }) => (
        <Link
          href={`/character/${encodeURIComponent(row.original.characterName)}`}
          className="text-[13px] font-medium text-ink hover:text-sage hover:underline underline-offset-2 transition-colors"
        >
          {row.original.characterName}
        </Link>
      ),
    },
    {
      accessorKey: "level",
      header: () => (
        <span className="font-mono text-[10px] uppercase tracking-[0.07em] text-ink-3 font-medium">
          {t("table.headers.level")}
        </span>
      ),
      cell: ({ row }) => (
        <span className="font-mono text-[12px] text-ink-3">
          {t("table.lvPrefix", { n: row.original.level })}
        </span>
      ),
    },
    {
      accessorKey: "vocation",
      header: ({ column }) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          className="font-mono text-[10px] uppercase tracking-[0.07em] text-ink-3 font-medium h-auto p-0 hover:text-ink hover:bg-transparent"
        >
          {t("table.headers.vocation")}{" "}
          <ArrowsDownUp className="ml-1.5 h-3 w-3" />
        </Button>
      ),
      cell: ({ row }) => (
        <span className="font-mono text-[10px] font-medium tracking-[0.05em] bg-paper-3 text-ink-2 px-2 py-1 rounded-full border border-border">
          {getVocationLabel(row.original.vocation)}
        </span>
      ),
    },
    {
      accessorKey: "experienceGained",
      header: ({ column }) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          className="font-mono text-[10px] uppercase tracking-[0.07em] text-ink-3 font-medium h-auto p-0 hover:text-ink hover:bg-transparent ml-auto flex"
        >
          {t("table.headers.xpGain")}{" "}
          <ArrowsDownUp className="ml-1.5 h-3 w-3" />
        </Button>
      ),
      cell: ({ row }) => {
        const gain = row.original.experienceGained;
        return (
          <span className="font-mono text-[12px] font-medium text-sage text-right block tabular-nums">
            {gain > 0 ? "+" : ""}
            {formatNumberToLocale(gain)}
          </span>
        );
      },
    },
  ];

  const table = useReactTable({
    data: filteredRows,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onSortingChange: setSorting,
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onColumnFiltersChange: setColumnFilters,
    state: { sorting, columnFilters },
    initialState: { pagination: { pageSize: 50 } },
  });

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[...Array(8)].map((_, i) => (
          <Skeleton key={i} className="h-11 w-full rounded-sm" />
        ))}
      </div>
    );
  }

  if (!data?.topGainers || data.topGainers.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3 text-center border border-border rounded-md bg-paper-2">
        <MagnifyingGlass className="w-10 h-10 text-ink-4" />
        <p className="text-sm font-medium text-ink">{t("noResults.title")}</p>
        <p className="text-sm text-ink-3 max-w-sm">
          {t("noResults.description")}
        </p>
      </div>
    );
  }

  // Podium: top 3
  const top3 = data.topGainers.slice(0, 3);
  const [first, second, third] = top3;

  return (
    <div className="space-y-6">
      {/* Active server banner */}
      <Card
        radius="md"
        padding="sm"
        className="border border-border bg-paper-2"
      >
        <div className="font-mono text-[9px] tracking-[0.1em] uppercase text-ink-3 mb-1">
          {t("serverRankings")}
        </div>
        <div className="text-[20px] font-medium tracking-[-0.02em] text-ink capitalize">
          {data.world.toLowerCase()}
        </div>
      </Card>

      {/* Vocation filter */}
      <div
        role="group"
        aria-label={t("vocationFilter.label")}
        className="flex flex-wrap gap-2"
      >
        {vocationOptions.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={vocationFilter === option}
            onClick={() => setVocationFilter(option)}
            className={`h-9 rounded-full px-4 text-[13px] transition-colors ${
              vocationFilter === option
                ? "bg-brand text-[#0d0e10]"
                : "bg-paper-3 text-ink-2 hover:text-ink"
            }`}
          >
            {t(`vocationFilter.options.${option}`)}
          </button>
        ))}
      </div>

      {/* Podium */}
      {top3.length > 0 && (
        <Card
          radius="md"
          padding="md"
          className="border border-border bg-paper-2"
        >
          <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-sage font-medium mb-1 flex items-center gap-1.5">
            ↑ {t("topGainers.badge")}
          </div>
          <div className="font-mono text-[12px] text-ink-3 mb-6 text-center">
            {t("topGainers.title", { world: data.world })}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 max-w-[520px] mx-auto items-stretch sm:items-end justify-center">
            {/* 2nd */}
            {second && (
              <div className="order-2 sm:order-1 flex-1 w-full">
                <Card
                  radius="md"
                  padding="sm"
                  className="text-center border border-border bg-paper-2 h-full"
                >
                  <div className="font-mono text-[18px] font-medium text-ink-4 mb-2">
                    2
                  </div>
                  <div className="w-7 h-7 rounded-full bg-sage-light border border-sage-mid flex items-center justify-center font-mono text-[9px] font-medium text-sage mx-auto mb-2">
                    {second.characterName[0]}
                  </div>
                  <div className="text-[12px] font-medium text-ink mb-0.5 truncate">
                    {second.characterName}
                  </div>
                  <div className="font-mono text-[10px] text-ink-3 mb-1.5">
                    lv. {second.level}
                  </div>
                  <div className="font-mono text-[11px] font-medium text-sage">
                    {formatNumberToLocale(second.experienceGained)}
                  </div>
                </Card>
              </div>
            )}
            {/* 1st */}
            {first && (
              <div
                className="order-1 sm:order-2 flex-1 w-full rounded-[24px] p-5 text-center flex flex-col justify-center items-center gap-1"
                style={{
                  background: "var(--gold-tint)",
                  boxShadow:
                    "0 0 32px color-mix(in srgb, var(--gold-text) 22%, transparent)",
                }}
              >
                <div className="font-display text-[20px] font-medium text-gold-text mb-1">
                  1
                </div>
                <VocationAvatar
                  vocation={first.vocation}
                  name={first.characterName}
                  size={40}
                />
                <div className="text-[13px] font-medium text-ink mb-0.5 truncate">
                  {first.characterName}
                </div>
                <div className="font-mono text-[10px] text-ink-3 mb-1.5">
                  lv. {first.level}
                </div>
                <div className="font-mono text-[11px] font-medium text-gold-text">
                  {formatNumberToLocale(first.experienceGained)}
                </div>
              </div>
            )}
            {/* 3rd */}
            {third && (
              <div className="order-3 sm:order-3 flex-1 w-full">
                <Card
                  radius="md"
                  padding="sm"
                  className="text-center border border-border bg-paper-2 h-full"
                >
                  <div className="font-mono text-[18px] font-medium text-ink-4 mb-2">
                    3
                  </div>
                  <div className="w-7 h-7 rounded-full bg-sage-light border border-sage-mid flex items-center justify-center font-mono text-[9px] font-medium text-sage mx-auto mb-2">
                    {third.characterName[0]}
                  </div>
                  <div className="text-[12px] font-medium text-ink mb-0.5 truncate">
                    {third.characterName}
                  </div>
                  <div className="font-mono text-[10px] text-ink-3 mb-1.5">
                    lv. {third.level}
                  </div>
                  <div className="font-mono text-[11px] font-medium text-sage">
                    {formatNumberToLocale(third.experienceGained)}
                  </div>
                </Card>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Vocation filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col gap-1.5 w-full sm:flex-row sm:items-center sm:gap-3 sm:w-auto">
          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-3 font-medium flex-shrink-0">
            {t("filterVocation.label")}
          </span>
          <Select
            value={
              (table.getColumn("vocation")?.getFilterValue() as string) || "all"
            }
            onValueChange={(v) =>
              table
                .getColumn("vocation")
                ?.setFilterValue(v === "all" ? undefined : v)
            }
          >
            <SelectTrigger className="h-11 sm:h-8 text-base sm:text-[12px] bg-paper-2 border border-border-strong rounded-md w-full sm:w-44 text-ink-2">
              <SelectValue placeholder={t("filterVocation.placeholder")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("filterVocation.all")}</SelectItem>
              <SelectItem value="Knight">Knight</SelectItem>
              <SelectItem value="Paladin">Paladin</SelectItem>
              <SelectItem value="Sorcerer">Sorcerer</SelectItem>
              <SelectItem value="Druid">Druid</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-ink-3 sm:text-right">
          {t("showing", { n: table.getFilteredRowModel().rows.length })}
        </span>
      </div>

      {/* Table */}
      <DataTable table={table} />
    </div>
  );
};
