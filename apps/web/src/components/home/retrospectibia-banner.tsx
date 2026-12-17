"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { track } from "@/lib/analytics";

/** Heights of the little chart, one per month. */
const BARS = [28, 40, 34, 55, 48, 70, 62, 44, 78, 66, 88, 100];

/** The story's indigo poster in both themes, with its month chart moving. */
export function RetrospectibiaBanner() {
  const t = useTranslations("Homepage.retrospectibia");

  return (
    <Link
      href="/retrospectibia"
      onClick={() => track("retrospectibia_cta_clicked", { location: "home" })}
      className="lift group relative flex flex-wrap items-center gap-x-8 gap-y-5 overflow-hidden rounded-[32px] bg-[#8C8DFF] px-6 py-7 text-[#0D0E10] shadow-[var(--shadow)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:px-8"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 flex w-[55%] items-end gap-1.5 px-6 opacity-[0.14] sm:gap-2.5"
      >
        {BARS.map((height, month) => (
          <span
            key={`bar-${month + 1}`}
            className="story-grow-y block flex-1 origin-bottom rounded-t-lg bg-[#0D0E10]"
            style={{
              height: `${height}%`,
              animationDelay: `${200 + month * 60}ms`,
            }}
          />
        ))}
      </span>
      <span className="relative flex min-w-[240px] flex-1 flex-col gap-1.5">
        <span className="text-[12px] font-semibold uppercase tracking-[0.12em]">
          {t("eyebrow")}
        </span>
        <span
          className="font-display text-[clamp(28px,4.2vw,44px)] font-semibold leading-[1.02] tracking-[-0.03em]"
          style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
        >
          {t("title")}
        </span>
        <span className="max-w-[34rem] text-[15px] font-medium">
          {t("description")}
        </span>
      </span>
      <span className="relative inline-flex h-11 items-center gap-2 rounded-full bg-[#0D0E10] px-5 text-[14px] font-semibold text-[#F2F2EF] transition-transform duration-300 group-hover:translate-x-0.5">
        {t("cta")}
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 12h14 M13 6l6 6-6 6" />
        </svg>
      </span>
    </Link>
  );
}
