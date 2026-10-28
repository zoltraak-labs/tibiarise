"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { HoloBanner } from "@/components/rise-card/holo-banner";
import { HoloCard } from "@/components/rise-card/holo-card";
import {
  EmbedCodes,
  ImageActions,
  riseCardUrls,
  SECONDARY_BUTTON,
} from "@/components/rise-card/share-kit";
import type { RiseCardData, WeeklyRecap } from "@/domains/rise-card";
import { Link } from "@/i18n/routing";
import { type AppLocale, calendarDay, formatDate } from "@/lib/format";

const PANEL = "rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)] sm:p-8";
const HEADING =
  "font-display font-semibold tracking-[-0.015em] text-ink [font-variation-settings:'SOFT'_100,'opsz'_144]";

/**
 * The share page: the interactive card first, then the weekly recap and the
 * live signature, each with the file, a share button and the paste codes.
 */
export default function RiseCardView({
  card,
  recap,
  origin,
}: {
  card: RiseCardData;
  recap: WeeklyRecap | null;
  origin: string;
}) {
  const t = useTranslations("RiseCardPage");
  const locale = useLocale() as AppLocale;
  const urls = riseCardUrls(origin, card.name, locale);
  const [size, setSize] = useState<"banner" | "forum">("banner");
  const signatureUrl = size === "forum" ? urls.forum : urls.banner;
  const day = (value: string) =>
    formatDate(calendarDay(value), locale, { day: "numeric", month: "short" });

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 pb-[72px] pt-4 sm:px-8">
      <section className="grid items-center gap-8 md:grid-cols-[minmax(0,400px)_minmax(0,1fr)] md:gap-12">
        <HoloCard data={card} className="mx-auto max-w-[400px]" />
        <div className="flex min-w-0 flex-col gap-4">
          <span className="text-[12px] uppercase tracking-[0.14em] text-brand-text">
            RiseCard
          </span>
          <h1
            className={`${HEADING} text-[clamp(32px,5vw,48px)] leading-[1.02]`}
          >
            {t("title", { name: card.name })}
          </h1>
          <p className="max-w-[56ch] text-[15px] text-ink-2">{t("intro")}</p>
          <ImageActions
            imageUrl={urls.card}
            pageUrl={urls.page}
            fileName={`risecard-${card.name}.png`}
            title={t("title", { name: card.name })}
          />
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/character/${encodeURIComponent(card.name)}`}
              className={SECONDARY_BUTTON}
            >
              {t("backToProfile")}
            </Link>
          </div>
          <p className="text-[13px] text-ink-3">{t("rarityHint")}</p>
        </div>
      </section>

      <section
        className={`${PANEL} grid gap-6 md:grid-cols-[minmax(0,280px)_minmax(0,1fr)] md:gap-10`}
      >
        <div className="order-2 md:order-1">
          {recap ? (
            // biome-ignore lint/performance/noImgElement: server-rendered PNG preview, already sized
            <img
              src={urls.recap}
              alt={t("recap.alt", { name: card.name })}
              width={1080}
              height={1920}
              loading="lazy"
              className="mx-auto h-auto w-full max-w-[280px] rounded-[22px] shadow-[var(--shadow)]"
            />
          ) : (
            <p className="text-[14px] text-ink-3">{t("recap.empty")}</p>
          )}
        </div>
        <div className="order-1 flex min-w-0 flex-col gap-4 md:order-2">
          <h2 className={`${HEADING} text-[26px]`}>{t("recap.title")}</h2>
          <p className="max-w-[56ch] text-[15px] text-ink-2">
            {recap
              ? t("recap.summary", {
                  from: day(recap.from),
                  to: day(recap.to),
                  levels: recap.levelsGained,
                })
              : t("recap.intro")}
          </p>
          {recap && (
            <ImageActions
              imageUrl={urls.recap}
              pageUrl={urls.page}
              fileName={`recap-${card.name}.png`}
              title={t("recap.title")}
            />
          )}
          <p className="text-[13px] text-ink-3">{t("recap.hint")}</p>
        </div>
      </section>

      <section id="signature" className={`${PANEL} grid scroll-mt-24 gap-6`}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-2">
            <h2 className={`${HEADING} text-[26px]`}>{t("signature.title")}</h2>
            <p className="max-w-[60ch] text-[15px] text-ink-2">
              {t("signature.intro")}
            </p>
          </div>
          <div
            className="flex gap-2"
            role="group"
            aria-label={t("signature.size")}
          >
            {(["banner", "forum"] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={size === option}
                onClick={() => setSize(option)}
                className={`${SECONDARY_BUTTON} ${size === option ? "ring-2 ring-brand" : ""}`}
              >
                {t(`signature.${option}`)}
              </button>
            ))}
          </div>
        </div>
        <div className="rounded-[22px] bg-[#0b0c11] p-4 sm:p-6">
          {size === "banner" ? (
            <HoloBanner data={card} className="mx-auto max-w-[760px]" />
          ) : (
            // biome-ignore lint/performance/noImgElement: the forum strip is the PNG itself
            <img
              src={urls.forum}
              alt={t("signature.alt", { name: card.name })}
              width={468}
              height={60}
              className="mx-auto h-auto max-w-full"
            />
          )}
        </div>
        <EmbedCodes
          imageUrl={signatureUrl}
          linkUrl={urls.page}
          alt={t("signature.alt", { name: card.name })}
        />
        <p className="text-[13px] text-ink-3">{t("signature.hint")}</p>
      </section>
    </div>
  );
}
