"use client";
import { Link } from "@/i18n/routing";
import { PlayerExperienceByWorld } from "@/models/experience-by-world.model";
import { useGetExperienceByWorld } from "@/queries/experience-by-world.queries";
import { formatNumberToLocale } from "@/utils/format-number";
import {
  ColumnDef,
  ColumnFiltersState,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  SortingState,
  useReactTable,
} from "@tanstack/react-table";
import { ArrowsDownUp, MagnifyingGlass, Trophy, Sparkle, Medal } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { DataTable } from "../general/data-table";
import { Button, Label, Skeleton, Card } from "@tibiarise/ui";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@tibiarise/ui";
import { useSearchParams } from "next/navigation";

const getVocationLabel = (vocation: string) => {
  const v = vocation.toLowerCase();
  if (v.includes("knight")) return "Knight";
  if (v.includes("paladin")) return "Paladin";
  if (v.includes("sorcerer")) return "Sorcerer";
  if (v.includes("druid")) return "Druid";
  return vocation;
};

export const ExperienceByWorldTable = () => {
  const t = useTranslations("ExperienceByWorldPage");
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const { data, isLoading } = useGetExperienceByWorld();
  const searchParams = useSearchParams();

  const columns: ColumnDef<PlayerExperienceByWorld>[] = [
    {
      accessorKey: "rank",
      header: () => (
        <span className="font-mono text-[10px] uppercase tracking-[0.07em] text-muted-foreground font-medium pl-2">
          {t("table.headers.rank")}
        </span>
      ),
      cell: ({ row }) => (
        <span className={`font-mono text-[12px] pl-2 ${row.index < 3 ? "text-sage font-medium" : "text-muted-foreground/50"}`}>
          {row.index + 1}
        </span>
      ),
    },
    {
      accessorKey: "characterName",
      header: ({ column }) => (
        <Button variant="ghost" size="sm" onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          className="font-mono text-[10px] uppercase tracking-[0.07em] text-muted-foreground font-medium h-auto p-0 hover:text-foreground hover:bg-transparent">
          {t("table.headers.name")} <ArrowsDownUp className="ml-1.5 h-3 w-3" />
        </Button>
      ),
      cell: ({ row }) => (
        <Link href={`/character/${row.original.characterName}`}
          className="text-[13px] font-medium text-foreground hover:text-sage hover:underline underline-offset-2 transition-colors">
          {row.original.characterName}
        </Link>
      ),
    },
    {
      accessorKey: "level",
      header: () => (
        <span className="font-mono text-[10px] uppercase tracking-[0.07em] text-muted-foreground font-medium">
          {t("table.headers.level")}
        </span>
      ),
      cell: ({ row }) => (
        <span className="font-mono text-[12px] text-muted-foreground">
          {t("table.lvPrefix", { n: row.original.level })}
        </span>
      ),
    },
    {
      accessorKey: "vocation",
      header: ({ column }) => (
        <Button variant="ghost" size="sm" onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          className="font-mono text-[10px] uppercase tracking-[0.07em] text-muted-foreground font-medium h-auto p-0 hover:text-foreground hover:bg-transparent">
          {t("table.headers.vocation")} <ArrowsDownUp className="ml-1.5 h-3 w-3" />
        </Button>
      ),
      cell: ({ row }) => (
        <span className="font-mono text-[10px] font-medium tracking-[0.05em] bg-muted/50 text-muted-foreground px-2 py-1 rounded-full">
          {getVocationLabel(row.original.vocation)}
        </span>
      ),
    },
    {
      accessorKey: "experienceGained",
      header: ({ column }) => (
        <Button variant="ghost" size="sm" onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          className="font-mono text-[10px] uppercase tracking-[0.07em] text-muted-foreground font-medium h-auto p-0 hover:text-foreground hover:bg-transparent ml-auto flex">
          {t("table.headers.xpGain")} <ArrowsDownUp className="ml-1.5 h-3 w-3" />
        </Button>
      ),
      cell: ({ row }) => {
        const gain = row.original.experienceGained;
        return (
          <span className="font-mono text-[12px] font-medium text-sage text-right block tabular-nums">
            {gain > 0 ? "+" : ""}{formatNumberToLocale(gain)}
          </span>
        );
      },
    },
  ];

  const table = useReactTable({
    data: data?.topGainers || [],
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
          <Skeleton key={i} className="h-11 w-full rounded-[var(--radius-sm)]" />
        ))}
      </div>
    );
  }

  if (!data?.topGainers || data.topGainers.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3 text-center border border-border/50 rounded-[var(--radius-md)] bg-card">
        <MagnifyingGlass className="w-10 h-10 text-muted-foreground/30" />
        <p className="text-sm font-medium text-foreground">{t("noResults.title")}</p>
        <p className="text-sm text-muted-foreground max-w-sm">{t("noResults.description")}</p>
      </div>
    );
  }

  // Podium: top 3
  const top3 = data.topGainers.slice(0, 3);
  const [first, second, third] = top3;

  return (
    <div className="space-y-6">
      {/* Active server banner */}
      <Card radius="md" padding="sm">
        <div className="font-mono text-[9px] tracking-[0.1em] uppercase text-muted-foreground mb-1">
          {t("serverRankings")}
        </div>
        <div className="text-[20px] font-medium tracking-[-0.02em] text-foreground capitalize">
          {data.world.toLowerCase()}
        </div>
      </Card>

      {/* Podium */}
      {top3.length > 0 && (
        <Card radius="md" padding="md">
          <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-sage font-medium mb-1 flex items-center gap-1.5">
            ↑ {t("topGainers.badge")}
          </div>
          <div className="font-mono text-[12px] text-muted-foreground mb-6 text-center">
            {t("topGainers.title", { world: data.world })}
          </div>

          <div className="grid grid-cols-3 gap-3 max-w-[520px] mx-auto items-end">
            {/* 2nd */}
            {second && (
              <Card radius="md" padding="sm" className="text-center">
                <div className="font-mono text-[18px] font-medium text-muted-foreground/50 mb-2">2</div>
                <div className="w-7 h-7 rounded-full bg-sage-light border border-sage-mid/60 flex items-center justify-center font-mono text-[9px] font-medium text-sage mx-auto mb-2">
                  {second.characterName[0]}
                </div>
                <div className="text-[12px] font-medium text-foreground mb-0.5 truncate">{second.characterName}</div>
                <div className="font-mono text-[10px] text-muted-foreground mb-1.5">lv. {second.level}</div>
                <div className="font-mono text-[11px] font-medium text-sage">{formatNumberToLocale(second.experienceGained)}</div>
              </Card>
            )}
            {/* 1st */}
            {first && (
              <div className="bg-sage text-white rounded-[var(--radius-md)] p-5 text-center">
                <div className="font-mono text-[20px] font-medium text-white/60 mb-2">1</div>
                <div className="w-8 h-8 rounded-full bg-white/20 border border-white/30 flex items-center justify-center font-mono text-[11px] font-medium text-white mx-auto mb-2">
                  {first.characterName[0]}
                </div>
                <div className="text-[13px] font-medium text-white mb-0.5 truncate">{first.characterName}</div>
                <div className="font-mono text-[10px] text-white/70 mb-1.5">lv. {first.level}</div>
                <div className="font-mono text-[11px] font-medium text-white">{formatNumberToLocale(first.experienceGained)}</div>
              </div>
            )}
            {/* 3rd */}
            {third && (
              <Card radius="md" padding="sm" className="text-center">
                <div className="font-mono text-[18px] font-medium text-muted-foreground/50 mb-2">3</div>
                <div className="w-7 h-7 rounded-full bg-sage-light border border-sage-mid/60 flex items-center justify-center font-mono text-[9px] font-medium text-sage mx-auto mb-2">
                  {third.characterName[0]}
                </div>
                <div className="text-[12px] font-medium text-foreground mb-0.5 truncate">{third.characterName}</div>
                <div className="font-mono text-[10px] text-muted-foreground mb-1.5">lv. {third.level}</div>
                <div className="font-mono text-[11px] font-medium text-sage">{formatNumberToLocale(third.experienceGained)}</div>
              </Card>
            )}
          </div>
        </Card>
      )}

      {/* Vocation filter */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground font-medium">
            {t("filterVocation.label")}
          </span>
          <Select
            value={(table.getColumn("vocation")?.getFilterValue() as string) || "all"}
            onValueChange={(v) => table.getColumn("vocation")?.setFilterValue(v === "all" ? undefined : v)}
          >
            <SelectTrigger className="h-8 text-[12px] bg-card border-border/70 rounded-[var(--radius-sm)] w-44">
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
        <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-muted-foreground">
          {t("showing", { n: table.getFilteredRowModel().rows.length })}
        </span>
      </div>

      {/* Table */}
      <Card radius="md" padding="none" className="overflow-hidden">
        <DataTable table={table} />
      </Card>
    </div>
  );
};
