"use client";

import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import { HoloCard } from "@/components/rise-card/holo-card";
import {
  ImageActions,
  riseCardUrls,
  SECONDARY_BUTTON,
} from "@/components/rise-card/share-kit";
import { buildRiseCard, buildWeeklyRecap } from "@/domains/rise-card";
import { Link } from "@/i18n/routing";
import { useGetCharacterData } from "@/queries/character-data.queries";

/**
 * "Share your achievements" on the profile: the holo card at a glance and
 * the files to post. Open to every visitor; the card only uses public data.
 */
export function RiseCardSection() {
  const t = useTranslations("RiseCardPage.profile");
  const locale = useLocale();
  const { data } = useGetCharacterData();
  const card = useMemo(() => (data ? buildRiseCard(data) : null), [data]);
  const hasRecap = useMemo(
    () => (data ? buildWeeklyRecap(data) !== null : false),
    [data],
  );
  if (!data || !card) return null;

  const urls = riseCardUrls("", card.name, locale);
  const pagePath = `/card/${encodeURIComponent(card.name)}`;

  return (
    <section
      data-reveal=""
      aria-labelledby="rise-card-title"
      className="grid items-center gap-6 rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)] sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)] sm:gap-10"
    >
      <HoloCard data={card} className="mx-auto max-w-[220px]" />
      <div className="flex min-w-0 flex-col gap-3">
        <h2
          id="rise-card-title"
          className="font-display text-[24px] font-semibold tracking-[-0.015em] text-ink"
          style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
        >
          {t("title")}
        </h2>
        <p className="max-w-[56ch] text-[14px] text-ink-2">{t("intro")}</p>
        <ImageActions
          imageUrl={urls.card}
          pageUrl={urls.page}
          fileName={`risecard-${card.name}.png`}
          title={t("title")}
        />
        <div className="flex flex-wrap gap-2">
          <Link href={pagePath} className={SECONDARY_BUTTON}>
            {t("open")}
          </Link>
          {hasRecap && (
            <a
              href={urls.recap}
              download={`recap-${card.name}.png`}
              className={SECONDARY_BUTTON}
            >
              {t("recap")}
            </a>
          )}
          <Link href={`${pagePath}#signature`} className={SECONDARY_BUTTON}>
            {t("signature")}
          </Link>
        </div>
      </div>
    </section>
  );
}
