"use client";

import { StarIcon } from "@phosphor-icons/react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
  MIN_RATINGS_FOR_STRUCTURED_DATA,
  type RateableTool,
  type RatingSummary,
} from "@/domains/tool-rating";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";

const STORAGE_KEY = (tool: string) => `tibiarise:tool-rating:${tool}`;

function readStoredVote(tool: string): number | null {
  try {
    const value = Number(window.localStorage.getItem(STORAGE_KEY(tool)));
    return value >= 1 && value <= 5 ? value : null;
  } catch {
    return null;
  }
}

function storeVote(tool: string, rating: number) {
  try {
    window.localStorage.setItem(STORAGE_KEY(tool), String(rating));
  } catch {
    // Private mode or blocked storage: the vote still counts server-side.
  }
}

/**
 * "Rate this tool" stars under a tool. Votes feed the page's AggregateRating
 * structured data once there are enough of them; the visible average shows
 * from the same threshold so the page and Google always agree.
 */
export function ToolRating({
  tool,
  initialSummary,
}: {
  tool: RateableTool;
  initialSummary: RatingSummary | null;
}) {
  const t = useTranslations("ToolRating");
  const locale = useLocale();
  const [summary, setSummary] = useState(initialSummary);
  const [vote, setVote] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error">(
    "idle",
  );

  useEffect(() => {
    setVote(readStoredVote(tool));
  }, [tool]);

  async function rate(rating: number) {
    setVote(rating);
    setStatus("sending");
    try {
      const response = await fetch("/api/tool-ratings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tool, rating }),
      });
      if (!response.ok) throw new Error(String(response.status));
      const data = (await response.json()) as {
        summary: RatingSummary | null;
      };
      setSummary(data.summary);
      storeVote(tool, rating);
      setStatus("done");
      track("tool_rated", { tool, rating });
    } catch {
      setStatus("error");
    }
  }

  const shown = hover ?? vote ?? 0;
  const average =
    summary && summary.count >= MIN_RATINGS_FOR_STRUCTURED_DATA
      ? new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(
          summary.average,
        )
      : null;

  return (
    <section
      aria-labelledby={`rate-${tool}`}
      className="mx-auto w-full max-w-[1200px] px-4 pt-10 sm:px-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[22px] bg-paper-2 px-6 py-5 shadow-[var(--shadow)]">
        <div>
          <h2 id={`rate-${tool}`} className="text-[15px] font-medium text-ink">
            {t("title")}
          </h2>
          <p className="text-[13px] text-ink-3" aria-live="polite">
            {status === "done"
              ? t("thanks")
              : status === "error"
                ? t("error")
                : average && summary
                  ? t("summary", { average, count: summary.count })
                  : t("prompt")}
          </p>
        </div>
        <fieldset
          className="flex items-center gap-1"
          onMouseLeave={() => setHover(null)}
        >
          <legend className="sr-only">{t("title")}</legend>
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              disabled={status === "sending"}
              aria-label={t("star", { count: star })}
              aria-pressed={vote === star}
              onMouseEnter={() => setHover(star)}
              onFocus={() => setHover(star)}
              onBlur={() => setHover(null)}
              onClick={() => rate(star)}
              className="press flex h-11 w-11 items-center justify-center rounded-full text-ink-3 hover:bg-paper-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] disabled:opacity-60"
            >
              <StarIcon
                size={24}
                weight={star <= shown ? "fill" : "regular"}
                aria-hidden="true"
                className={cn(star <= shown && "text-[#F6B93B]")}
              />
            </button>
          ))}
        </fieldset>
      </div>
    </section>
  );
}
