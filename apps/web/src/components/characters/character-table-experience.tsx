"use client";
import {
  CaretLeft,
  CaretRight,
  ClockCounterClockwise,
} from "@phosphor-icons/react";
import { gainDay } from "@tibiarise/shared";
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
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useGetCharacterData } from "@/queries/character-data.queries";
import { useLocalizedNumber } from "@/utils/use-localized-number";

export const ExperienceTable = () => {
  const t = useTranslations("CharacterPage");
  const format = useFormatter();
  const fmtNumber = useLocalizedNumber();
  const [page, setPage] = useState(1);
  const { data, isLoading } = useGetCharacterData(page);
  const characterTable = data?.experienceTable;
  const pagination = data?.pagination;

  // Paging used to drop focus to <body>, so a keyboard reader lost their place
  // in the table entirely and nothing announced the new page.
  const prevRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const pendingFocus = useRef<"prev" | "next" | null>(null);
  const restoredForPage = useRef(page);

  useEffect(() => {
    const intent = pendingFocus.current;
    // Restore once per page change, and only after the new rows have rendered.
    if (isLoading || !intent || restoredForPage.current === page) return;
    restoredForPage.current = page;
    pendingFocus.current = null;

    const target = intent === "prev" ? prevRef.current : nextRef.current;
    // Reaching the first or last page disables the button that got you there,
    // and a disabled button cannot hold focus. Fall back to its sibling so
    // focus stays inside the pager instead of resetting to the document.
    const fallback = intent === "prev" ? nextRef.current : prevRef.current;
    if (target && !target.disabled) target.focus();
    else if (fallback && !fallback.disabled) fallback.focus();
  }, [isLoading, page]);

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
      <Card radius="md" padding="none" className="p-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <ClockCounterClockwise className="w-8 h-8 text-ink-4" />
          <span className="text-[13px] text-ink-3">
            {t("experienceTable.noExperience")}
          </span>
        </div>
      </Card>
    );
  }

  // `pagination.total` counts stored snapshots. A gain needs two of them, so the
  // number of days this table can actually show is one lower — which is why the
  // pager used to offer a final page that was always empty.
  const gainDays = Math.max(0, (pagination?.total ?? 0) - 1);
  const pageCount = pagination
    ? Math.max(1, Math.ceil(gainDays / pagination.pageSize))
    : 1;

  return (
    <Card radius="md" padding="none" className="overflow-hidden">
      <div className="px-5 py-3.5 border-b border-border">
        {/* The heading used to read "Experience on last 30 days" over a table
            that paginates the whole history. It names what it holds now. */}
        <h2 className="text-[15px] font-medium text-ink">
          {t("experienceTable.titleTracked", { days: gainDays })}
        </h2>
      </div>

      {/* This clipped 83px of the last column at 390px with no cue at all: no
          fade, no styled scrollbar, and an overlay scrollbar taking no layout
          space. Dressing the cut edge up was the wrong fix — four columns of
          nine-digit numbers do not belong on a 390px screen. The running total
          is dropped below `sm` instead, where it is the least decision-relevant
          of the four and the newest value is already in the identity card. The
          scroller stays as a safety net for unusually wide content. */}
      <div className="table-scroller overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent border-b border-border bg-paper-3">
              {["date", "xpGain", "level", "totalExperience"].map((h) => (
                <TableHead
                  key={h}
                  className={`font-mono text-[11px] uppercase tracking-[0.07em] text-ink-3 font-medium py-3 px-4 first:pl-5 last:pr-5 last:text-right ${
                    h === "totalExperience" ? "hidden sm:table-cell" : ""
                  }`}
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
                    {format.dateTime(gainDay(day.date), {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                    })}
                  </TableCell>
                  <TableCell className="py-[11px] px-4">
                    <span
                      className={`font-mono text-[12px] font-medium ${isPositive ? "text-sage" : isNegative ? "text-terra-text" : "text-ink-3"}`}
                    >
                      {isPositive
                        ? `+${fmtNumber(day.experience)}`
                        : fmtNumber(day.experience)}
                    </span>
                  </TableCell>
                  <TableCell className="py-[11px] px-4 font-mono text-[12px] text-ink-3">
                    {t("experienceTable.lvPrefix", { n: day.level })}
                  </TableCell>
                  <TableCell className="hidden py-[11px] px-4 pr-5 text-right font-mono text-[12px] text-ink-3 sm:table-cell">
                    {fmtNumber(day.totalExperience)}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {pagination && pageCount > 1 && (
        <div className="flex items-center justify-between px-5 py-3 border-t border-border">
          <span aria-live="polite" className="font-mono text-[11px] text-ink-3">
            {t("experienceTable.pagination", { page, max: pageCount })}
          </span>
          <div className="flex items-center gap-1">
            <Button
              ref={prevRef}
              variant="ghost"
              size="sm"
              aria-label={t("experienceTable.previousPage")}
              disabled={page === 1}
              onClick={() => {
                pendingFocus.current = "prev";
                setPage((p) => p - 1);
              }}
              className="h-11 w-11 p-0 text-ink-3 hover:text-ink disabled:opacity-30"
            >
              <CaretLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </Button>
            <Button
              ref={nextRef}
              variant="ghost"
              size="sm"
              aria-label={t("experienceTable.nextPage")}
              disabled={!pagination.hasMore}
              onClick={() => {
                pendingFocus.current = "next";
                setPage((p) => p + 1);
              }}
              className="h-11 w-11 p-0 text-ink-3 hover:text-ink disabled:opacity-30"
            >
              <CaretRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
};
