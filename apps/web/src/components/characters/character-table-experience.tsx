"use client";
import moment from "moment";
import { useState } from "react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useGetCharacterData } from "@/queries/character-data.queries";
import { formatNumberToLocale } from "@/utils/format-number";
import { useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Skeleton } from "../ui/skeleton";
import { Calendar, ClockCounterClockwise, CaretLeft, CaretRight } from "@phosphor-icons/react";
import { Button } from "../ui/button";

export const ExperienceTable = () => {
  const t = useTranslations("CharacterPage");
  const [page, setPage] = useState(1);
  const { data, isLoading } = useGetCharacterData(page);
  const characterTable = data?.experienceTable;
  const pagination = data?.pagination;

  if (isLoading) {
    return (
      <Card className="mt-8 glass-premium rounded-3xl overflow-hidden">
        <CardHeader className="pb-2">
          <Skeleton className="h-6 w-48 rounded bg-white/10" />
        </CardHeader>
        <CardContent className="p-0 animate-pulse">
          <Table>
            <TableHeader className="bg-white/5 border-b border-white/5">
              <TableRow className="border-b border-white/5 hover:bg-transparent">
                <TableHead><Skeleton className="h-4 w-20 bg-white/10" /></TableHead>
                <TableHead><Skeleton className="h-4 w-24 bg-white/10" /></TableHead>
                <TableHead><Skeleton className="h-4 w-12 bg-white/10" /></TableHead>
                <TableHead className="text-right"><Skeleton className="h-4 w-32 ml-auto bg-white/10" /></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[1, 2, 3, 4, 5].map((i) => (
                <TableRow key={i} className="border-b border-white/5 last:border-0 hover:bg-transparent">
                  <TableCell><Skeleton className="h-5 w-24 bg-white/10" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-28 bg-white/10" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-10 bg-white/10" /></TableCell>
                  <TableCell className="text-right"><Skeleton className="h-5 w-36 ml-auto bg-white/10" /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    );
  }

  if (!characterTable || characterTable.length === 0) {
    return (
      <div className="mt-12 text-center glass-premium border border-white/5 rounded-3xl p-8 max-w-md mx-auto">
        <ClockCounterClockwise className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
        <span className="text-sm font-bold text-muted-foreground">{t("experienceTable.noExperience")}</span>
      </div>
    );
  }

  return (
    <Card className="mt-8 glass-premium rounded-3xl overflow-hidden relative group">
      <div className="absolute inset-0 bg-gradient-to-br from-primary/2 to-transparent opacity-30 pointer-events-none" />
      
      <CardHeader className="border-b border-border/60 relative z-10 py-5">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-primary/10 rounded-xl border border-primary/20 text-primary">
            <ClockCounterClockwise className="w-5 h-5" />
          </div>
          <CardTitle className="font-heading font-black text-xl text-foreground">
            {t("experienceTable.title", { defaultMessage: "Experience History" })}
          </CardTitle>
        </div>
      </CardHeader>

      <CardContent className="p-0 relative z-10">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-white/[0.02]">
              <TableRow className="hover:bg-transparent border-b border-white/5">
                <TableHead className="font-black uppercase tracking-wider text-xs text-muted-foreground/80 py-4 pl-6">
                  {t("experienceTable.headers.date")}
                </TableHead>
                <TableHead className="font-black uppercase tracking-wider text-xs text-muted-foreground/80 py-4">
                  {t("experienceTable.headers.xpGain")}
                </TableHead>
                <TableHead className="font-black uppercase tracking-wider text-xs text-muted-foreground/80 py-4">
                  {t("experienceTable.headers.level")}
                </TableHead>
                <TableHead className="font-black uppercase tracking-wider text-xs text-muted-foreground/80 py-4 text-right pr-6">
                  {t("experienceTable.headers.totalExperience")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {characterTable?.map((day, index) => {
                const isPositive = Math.sign(day.experience) === 1;
                const isNegative = Math.sign(day.experience) === -1;

                return (
                  <TableRow
                    key={day.date}
                    className="hover:bg-white/[0.02] border-b border-white/5 last:border-0 transition-all duration-300 group"
                    style={{ animationDelay: `${index * 50}ms` }}
                  >
                    <TableCell className="py-4 pl-6 font-semibold text-muted-foreground group-hover:text-foreground transition-colors flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-muted-foreground/40 group-hover:text-primary/60 transition-colors" />
                      <span>{moment(day.date).subtract(1, "day").format("DD/MM/YYYY")}</span>
                    </TableCell>
                    <TableCell>
                      <span className={`font-mono font-black text-sm ${
                        isPositive
                          ? "text-emerald-600 dark:text-emerald-400 drop-shadow-[0_0_8px_rgba(52,211,153,0.15)] dark:drop-shadow-[0_0_8px_rgba(52,211,153,0.3)]"
                          : isNegative
                            ? "text-rose-600 dark:text-rose-400 drop-shadow-[0_0_8px_rgba(251,113,133,0.15)] dark:drop-shadow-[0_0_8px_rgba(251,113,133,0.3)]"
                            : "text-muted-foreground"
                      }`}>
                        {isPositive
                          ? `+${formatNumberToLocale(day.experience)}`
                          : formatNumberToLocale(day.experience)}
                      </span>
                    </TableCell>
                    <TableCell className="py-4">
                      <span className="font-mono font-bold text-xs bg-muted/80 border border-border/80 px-2 py-0.5 rounded-lg text-foreground/85">
                        {t("experienceTable.lvPrefix", { n: day.level })}
                      </span>
                    </TableCell>
                    <TableCell className="py-4 font-mono text-right text-muted-foreground group-hover:text-foreground transition-colors pr-6 font-semibold">
                      {formatNumberToLocale(day.totalExperience)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        {pagination && pagination.total > pagination.pageSize && (
          <div className="flex items-center justify-between px-6 py-4 border-t border-white/5">
            <span className="text-xs text-muted-foreground">
              {t("experienceTable.pagination", { page, max: Math.ceil(pagination.total / pagination.pageSize) })}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground hover:bg-white/5 disabled:opacity-30"
              >
                <CaretLeft className="w-4 h-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={!pagination.hasMore}
                onClick={() => setPage((p) => p + 1)}
                className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground hover:bg-white/5 disabled:opacity-30"
              >
                <CaretRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
