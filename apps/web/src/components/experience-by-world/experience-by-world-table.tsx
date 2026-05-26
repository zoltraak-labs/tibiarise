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
import {
  ArrowUpDown,
  Loader2,
  SearchX,
  Trophy,
  Sparkles,
  Swords,
  Shield,
  Zap,
  Medal,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { DataTable } from "../general/data-table";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import { Skeleton } from "../ui/skeleton";
import { useSearchParams } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

const getVocationStyle = (vocation: string) => {
  const voc = vocation.toLowerCase();
  if (voc.includes("knight")) {
    return {
      label: "Knight",
      color: "text-sky-400 bg-sky-400/10 border-sky-400/20",
      icon: "🛡️",
    };
  } else if (voc.includes("paladin")) {
    return {
      label: "Paladin",
      color: "text-emerald-400 bg-emerald-400/10 border-emerald-400/20",
      icon: "🏹",
    };
  } else if (voc.includes("sorcerer")) {
    return {
      label: "Sorcerer",
      color: "text-fuchsia-400 bg-fuchsia-400/10 border-fuchsia-400/20",
      icon: "🔥",
    };
  } else if (voc.includes("druid")) {
    return {
      label: "Druid",
      color: "text-cyan-400 bg-cyan-400/10 border-cyan-400/20",
      icon: "❄️",
    };
  }
  return {
    label: vocation,
    color:
      "text-muted-foreground bg-muted-foreground/10 border-muted-foreground/20",
    icon: "👤",
  };
};

export const ExperienceByWorldTable = () => {
  const t = useTranslations("ExperienceByWorldPage");
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const { data, isLoading } = useGetExperienceByWorld();
  const searchParams = useSearchParams();
  const worldName = searchParams.get("world") || "";

  const columns: ColumnDef<PlayerExperienceByWorld>[] = [
    {
      accessorKey: "rank",
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="hover:text-[#818CF8]"
          >
            Rank
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        );
      },
      cell: ({ row }) => {
        const index = row.index;
        if (index === 0)
          return (
            <span className="text-xl drop-shadow-[0_0_8px_rgba(250,204,21,0.5)]">
              🥇
            </span>
          );
        if (index === 1)
          return (
            <span className="text-xl drop-shadow-[0_0_8px_rgba(226,232,240,0.5)]">
              🥈
            </span>
          );
        if (index === 2)
          return (
            <span className="text-xl drop-shadow-[0_0_8px_rgba(217,119,6,0.5)]">
              🥉
            </span>
          );
        return (
          <span className="font-mono text-muted-foreground/70 font-semibold pl-2">
            #{index + 1}
          </span>
        );
      },
    },
    {
      accessorKey: "characterName",
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="hover:text-[#818CF8]"
          >
            {t("table.headers.name")}
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        );
      },
      cell: ({ row }) => {
        return (
          <Link
            href={`/character/${row.original.characterName}`}
            className="font-bold text-foreground hover:text-[#818CF8] hover:underline underline-offset-4 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
          >
            {row.original.characterName}
          </Link>
        );
      },
    },
    {
      accessorKey: "level",
      header: () => (
        <span className="pl-4 font-semibold text-muted-foreground">Level</span>
      ),
      cell: ({ row }) => (
        <span className="font-mono font-bold text-slate-300 bg-white/5 border border-white/5 px-2.5 py-0.5 rounded-lg text-xs">
          Lv. {row.original.level}
        </span>
      ),
    },
    {
      accessorKey: "vocation",
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="hover:text-[#818CF8]"
          >
            {t("table.headers.vocation")}
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        );
      },
      cell: ({ row }) => {
        const style = getVocationStyle(row.original.vocation);
        return (
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${style.color}`}
          >
            <span>{style.icon}</span>
            <span>{style.label}</span>
          </span>
        );
      },
    },
    {
      accessorKey: "experienceGained",
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="hover:text-[#818CF8]"
          >
            {t("table.headers.xpGain")}
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        );
      },
      cell: ({ row }) => {
        const gain = row.original.experienceGained;
        const sign = Math.sign(gain);
        return (
          <span
            className={`font-mono font-black text-sm ${
              sign === 1
                ? "text-emerald-400 drop-shadow-[0_0_8px_rgba(52,211,153,0.35)]"
                : sign === -1
                  ? "text-rose-400 drop-shadow-[0_0_8px_rgba(251,113,133,0.35)]"
                  : "text-muted-foreground"
            }`}
          >
            {sign === 1
              ? `+${formatNumberToLocale(gain)}`
              : formatNumberToLocale(gain)}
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
    state: {
      sorting,
      columnFilters,
    },
    initialState: {
      pagination: {
        pageSize: 50,
      },
    },
  });

  if (isLoading) {
    return (
      <div className="w-full max-w-7xl mx-auto pb-20">
        <div className="space-y-6">
          {/* Skeleton filter header */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 bg-white/[0.02] border border-white/5 p-4 rounded-2xl backdrop-blur-sm">
            <div className="flex flex-col gap-2 w-full md:w-64">
              <Skeleton className="h-4 w-32 ml-1 bg-white/10" />
              <Skeleton className="h-10 w-full rounded-xl bg-white/10" />
            </div>
            <Skeleton className="h-5 w-40 px-2 bg-white/10" />
          </div>

          {/* Skeleton data table */}
          <div className="rounded-[2rem] border border-white/5 bg-white/[0.01] backdrop-blur-md shadow-soft overflow-hidden">
            <div className="p-4 space-y-4 animate-pulse">
              {/* Header row */}
              <div className="grid grid-cols-5 pb-2 border-b border-white/5">
                <Skeleton className="h-5 w-12 bg-white/10" />
                <Skeleton className="h-5 w-24 bg-white/10" />
                <Skeleton className="h-5 w-16 bg-white/10" />
                <Skeleton className="h-5 w-20 bg-white/10" />
                <Skeleton className="h-5 w-20 ml-auto bg-white/10" />
              </div>
              {/* Data rows */}
              {[...Array(10)].map((_, i) => (
                <div
                  key={i}
                  className="grid grid-cols-5 py-2 border-b border-white/5 last:border-0"
                >
                  <Skeleton className="h-5 w-8 bg-white/10" />
                  <Skeleton className="h-5 w-36 bg-white/10" />
                  <Skeleton className="h-5 w-16 bg-white/10" />
                  <Skeleton className="h-5 w-24 bg-white/10" />
                  <Skeleton className="h-5 w-28 ml-auto bg-white/10" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!data?.topGainers || data.topGainers.length === 0) {
    return (
      <div className="w-full max-w-7xl mx-auto pb-20">
        <div className="flex flex-col items-center justify-center py-20 gap-4 text-center glass-premium border border-white/5 rounded-3xl bg-white/[0.01] p-8 max-w-2xl mx-auto">
          <SearchX className="w-16 h-16 text-muted-foreground/30 animate-pulse" />
          <div className="space-y-2">
            <p className="text-xl font-black font-heading text-foreground">
              No rankings found
            </p>
            <p className="text-sm text-muted-foreground max-w-md">
              Select a world and time period above, then click Search to view
              the premium leaderboard arena.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Slice top 3 for podium rendering
  const podiumPlayers = data.topGainers.slice(0, 3);
  const first = podiumPlayers[0];
  const second = podiumPlayers[1];
  const third = podiumPlayers[2];

  return (
    <div className="w-full max-w-7xl mx-auto pb-20 space-y-12">
      {/* World header */}
      <div className="p-6 glass-premium border border-white/5 rounded-3xl bg-gradient-to-r from-[#818CF8]/5 via-transparent to-[#A78BFA]/5">
        <div className="flex flex-col gap-1 text-center md:text-left">
          <div className="text-xs uppercase tracking-widest font-black text-muted-foreground">
            Active Server rankings
          </div>
          <h3 className="text-3xl md:text-4xl font-heading font-black text-foreground drop-shadow-[0_0_15px_rgba(255,255,255,0.1)]">
            {data.world.charAt(0).toUpperCase() +
              data.world.slice(1).toLowerCase()}
          </h3>
        </div>
      </div>

      {/* Champion Podium */}
      {podiumPlayers.length > 0 && (
        <div className="space-y-6">
          <div className="text-center space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-[#818CF8]/10 text-[#818CF8] border border-[#818CF8]/20">
              <Sparkles className="w-3 h-3" />
              <span>Podium Arena</span>
            </div>
            <h4 className="text-2xl font-bold font-heading text-foreground">
              Top Gainers of{" "}
              {data.world.charAt(0).toUpperCase() +
                data.world.slice(1).toLowerCase()}
            </h4>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end w-full max-w-5xl mx-auto pt-10">
            {/* 2nd Place Pedestal */}
            {second && (
              <div className="flex flex-col items-center order-2 md:order-1 group">
                {/* Character info */}
                <div className="text-center mb-4 space-y-1 transform group-hover:-translate-y-1 transition-all duration-300">
                  <div className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-slate-400/10 border border-slate-400/20 text-slate-300 font-bold mb-1 shadow-[0_0_12px_rgba(226,232,240,0.1)]">
                    2
                  </div>
                  <Link
                    href={`/character/${second.characterName}`}
                    className="block font-black text-base text-foreground hover:text-[#A78BFA] transition-colors"
                  >
                    {second.characterName}
                  </Link>
                  <div className="text-xs text-muted-foreground">
                    Lv. {second.level} •{" "}
                    {getVocationStyle(second.vocation).label}
                  </div>
                  <div className="font-mono font-black text-sm text-emerald-400 drop-shadow-[0_0_8px_rgba(52,211,153,0.3)]">
                    +{formatNumberToLocale(second.experienceGained)} XP
                  </div>
                </div>
                {/* Pedestal */}
                <div className="w-full h-32 md:h-44 rounded-t-3xl border border-[#A78BFA]/10 bg-gradient-to-t from-[#A78BFA]/10 via-[#A78BFA]/3 to-[#A78BFA]/0 flex flex-col justify-end items-center pb-4 backdrop-blur-md shadow-[0_0_20px_rgba(167,139,250,0.04)] relative">
                  <div className="absolute inset-0 bg-[#A78BFA]/2 rounded-t-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                  <Medal className="w-8 h-8 text-[#A78BFA] opacity-60 mb-2" />
                  <span className="text-xs uppercase font-bold tracking-widest text-[#A78BFA]/80">
                    Second Place
                  </span>
                </div>
              </div>
            )}

            {/* 1st Place Pedestal */}
            {first && (
              <div className="flex flex-col items-center order-1 md:order-2 group">
                {/* Character info */}
                <div className="text-center mb-4 space-y-1 transform group-hover:-translate-y-2 transition-all duration-300 relative z-10">
                  <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#818CF8]/25 border border-[#818CF8]/40 text-[#818CF8] font-bold mb-1 shadow-[0_0_15px_rgba(129,140,248,0.3)] animate-pulse">
                    <Trophy className="w-5 h-5 text-yellow-400" />
                  </div>
                  <Link
                    href={`/character/${first.characterName}`}
                    className="block font-black text-xl text-foreground hover:text-[#818CF8] transition-colors drop-shadow-[0_0_10px_rgba(255,255,255,0.15)]"
                  >
                    {first.characterName}
                  </Link>
                  <div className="text-xs text-[#818CF8] font-semibold">
                    Lv. {first.level} • {getVocationStyle(first.vocation).label}
                  </div>
                  <div className="font-mono font-black text-base text-emerald-400 drop-shadow-[0_0_12px_rgba(52,211,153,0.55)]">
                    +{formatNumberToLocale(first.experienceGained)} XP
                  </div>
                </div>
                {/* Pedestal */}
                <div className="w-full h-40 md:h-56 rounded-t-[2.5rem] border border-[#818CF8]/30 bg-gradient-to-t from-[#818CF8]/25 via-[#818CF8]/5 to-[#818CF8]/0 flex flex-col justify-end items-center pb-6 backdrop-blur-lg shadow-[0_0_35px_rgba(129,140,248,0.12)] relative">
                  <div className="absolute inset-0 bg-[#818CF8]/5 rounded-t-[2.5rem] opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                  <Trophy className="w-12 h-12 text-[#818CF8] mb-2 animate-bounce" />
                  <span className="text-xs uppercase font-bold tracking-widest text-[#818CF8]">
                    First Place
                  </span>
                </div>
              </div>
            )}

            {/* 3rd Place Pedestal */}
            {third && (
              <div className="flex flex-col items-center order-3 md:order-3 group">
                {/* Character info */}
                <div className="text-center mb-4 space-y-1 transform group-hover:-translate-y-1 transition-all duration-300">
                  <div className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-slate-400/10 border border-slate-400/20 text-slate-300 font-bold mb-1">
                    3
                  </div>
                  <Link
                    href={`/character/${third.characterName}`}
                    className="block font-black text-base text-foreground hover:text-white transition-colors"
                  >
                    {third.characterName}
                  </Link>
                  <div className="text-xs text-muted-foreground">
                    Lv. {third.level} • {getVocationStyle(third.vocation).label}
                  </div>
                  <div className="font-mono font-black text-sm text-emerald-400 drop-shadow-[0_0_8px_rgba(52,211,153,0.3)]">
                    +{formatNumberToLocale(third.experienceGained)} XP
                  </div>
                </div>
                {/* Pedestal */}
                <div className="w-full h-24 md:h-36 rounded-t-3xl border border-white/5 bg-gradient-to-t from-white/5 via-white/1 to-white/0 flex flex-col justify-end items-center pb-4 backdrop-blur-md shadow-[0_0_15px_rgba(255,255,255,0.01)] relative">
                  <div className="absolute inset-0 bg-white/[0.01] rounded-t-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                  <Medal className="w-8 h-8 text-amber-600 opacity-60 mb-2" />
                  <span className="text-xs uppercase font-bold tracking-widest text-muted-foreground">
                    Third Place
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Vocation filter & Table */}
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 p-5 glass-premium border border-white/5 rounded-3xl bg-white/[0.01] backdrop-blur-md">
          <div className="flex flex-col gap-2 w-full md:w-64">
            <Label
              htmlFor="vocation"
              className="text-muted-foreground/80 text-xs uppercase tracking-wider font-bold ml-1"
            >
              Filter by Vocation
            </Label>
            <Select
              value={
                (table.getColumn("vocation")?.getFilterValue() as string) ||
                "all"
              }
              onValueChange={(value) =>
                table
                  .getColumn("vocation")
                  ?.setFilterValue(value === "all" ? undefined : value)
              }
            >
              <SelectTrigger className="bg-black/40 border-white/5 h-11 rounded-2xl text-foreground font-semibold focus-visible:ring-2 focus-visible:ring-[#818CF8]">
                <SelectValue placeholder="Select vocation" />
              </SelectTrigger>
              <SelectContent className="bg-black/95 border-white/10 text-foreground">
                <SelectItem
                  value="all"
                  className="focus:bg-[#818CF8]/20 focus:text-white cursor-pointer font-semibold"
                >
                  All Vocations
                </SelectItem>
                <SelectItem
                  value="Knight"
                  className="focus:bg-[#818CF8]/20 focus:text-white cursor-pointer font-semibold"
                >
                  🛡️ Knight
                </SelectItem>
                <SelectItem
                  value="Paladin"
                  className="focus:bg-[#818CF8]/20 focus:text-white cursor-pointer font-semibold"
                >
                  🏹 Paladin
                </SelectItem>
                <SelectItem
                  value="Sorcerer"
                  className="focus:bg-[#818CF8]/20 focus:text-white cursor-pointer font-semibold"
                >
                  🔥 Sorcerer
                </SelectItem>
                <SelectItem
                  value="Druid"
                  className="focus:bg-[#818CF8]/20 focus:text-white cursor-pointer font-semibold"
                >
                  ❄️ Druid
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="text-xs text-muted-foreground font-black uppercase tracking-wider px-2">
            Showing {table.getFilteredRowModel().rows.length} characters
          </div>
        </div>

        <div className="rounded-[2rem] border border-white/5 bg-white/[0.01] backdrop-blur-md shadow-2xl overflow-hidden p-2">
          <DataTable table={table} />
        </div>
      </div>
    </div>
  );
};
