"use client";
import {
  CaretLeft,
  CaretRight,
  ClockCounterClockwise,
} from "@phosphor-icons/react";
import {
  Button,
  Card,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@tibiarise/ui";
import moment from "moment";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useGetCharacterData } from "@/queries/character-data.queries";
import { formatNumberToLocale } from "@/utils/format-number";

export const ExperienceTable = () => {
  const t = useTranslations("CharacterPage");
  const [page, setPage] = useState(1);
  const { data, isLoading } = useGetCharacterData(page);
  const characterTable = data?.experienceTable;
  const pagination = data?.pagination;
  // The table is titled "last 30 days", so pagination stops at 30 rows.
  const visibleDays = Math.min(pagination?.total ?? 0, 30);
  const pageCount = Math.ceil(visibleDays / (pagination?.pageSize || 1));

  if (isLoading) {
    return (
      <Card radius="md" padding="none" className="overflow-hidden">
        <div className="p-5 border-b border-border">
          <Skeleton className="h-4 w-40" />
        </div>
        <div className="p-4 space-y-2">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      </Card>
    );
  }

  if (!characterTable || characterTable.length === 0) {
    return (
      <Card
        radius="md"
        padding="lg"
        className="flex flex-col items-center gap-2 text-center"
      >
        <ClockCounterClockwise className="w-8 h-8 text-ink-4" />
        <span className="text-[13px] text-ink-3">
          {t("experienceTable.noExperience")}
        </span>
      </Card>
    );
  }

  return (
    <Card radius="md" padding="none" className="overflow-hidden">
      <div className="px-5 py-3.5 border-b border-border">
        <div className="text-[15px] font-medium text-ink">
          {t("experienceTable.title", { defaultMessage: "Experience History" })}
        </div>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent border-b border-border bg-paper-3">
              {["date", "xpGain", "level", "totalExperience"].map((h) => (
                <TableHead
                  key={h}
                  className="font-mono text-[9px] uppercase tracking-[0.07em] text-ink-3 font-medium py-3 px-4 first:pl-5 last:pr-5 last:text-right"
                >
                  {t(`experienceTable.headers.${h}`)}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {characterTable.map((day, index) => {
              const isPositive = day.experience > 0;
              const isNegative = day.experience < 0;
              const isAlt = index % 2 === 1;
              return (
                <TableRow
                  key={day.date}
                  className={`border-b border-border last:border-0 hover:bg-paper-4 transition-colors ${isAlt ? "bg-paper-3" : ""}`}
                >
                  <TableCell className="py-[11px] px-4 pl-5 font-mono text-[12px] text-ink-3">
                    {moment(day.date).subtract(1, "day").format("DD/MM/YYYY")}
                  </TableCell>
                  <TableCell className="py-[11px] px-4">
                    <span
                      className={`font-mono text-[12px] font-medium ${isPositive ? "text-sage" : isNegative ? "text-terra" : "text-ink-3"}`}
                    >
                      {isPositive
                        ? `+${formatNumberToLocale(day.experience)}`
                        : formatNumberToLocale(day.experience)}
                    </span>
                  </TableCell>
                  <TableCell className="py-[11px] px-4 font-mono text-[12px] text-ink-3">
                    {t("experienceTable.lvPrefix", { n: day.level })}
                  </TableCell>
                  <TableCell className="py-[11px] px-4 pr-5 font-mono text-[12px] text-ink-3 text-right">
                    {formatNumberToLocale(day.totalExperience)}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {pagination && visibleDays > pagination.pageSize && (
        <div className="flex items-center justify-between px-5 py-3 border-t border-border">
          <span className="font-mono text-[10px] text-ink-3">
            {t("experienceTable.pagination", {
              page,
              max: pageCount,
            })}
          </span>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
              aria-label={t("experienceTable.previousPage")}
              className="h-7 w-7 p-0 text-ink-3 hover:text-ink disabled:opacity-30"
            >
              <CaretLeft className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={page >= pageCount}
              onClick={() => setPage((p) => p + 1)}
              aria-label={t("experienceTable.nextPage")}
              className="h-7 w-7 p-0 text-ink-3 hover:text-ink disabled:opacity-30"
            >
              <CaretRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
};
