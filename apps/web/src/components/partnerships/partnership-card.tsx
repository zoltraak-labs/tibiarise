"use client";

import { ArrowSquareOut, Handshake } from "@phosphor-icons/react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { Link } from "@/i18n/routing";
import {
  type PartnershipPlacement,
  resolvePartnership,
  withPartnershipAttribution,
} from "@/lib/partnerships";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

function trackPartnershipEvent(
  event: "partnership_impression" | "partnership_click",
  campaignId: string,
  placement: PartnershipPlacement,
) {
  window.gtag?.("event", event, {
    campaign_id: campaignId,
    placement_id: placement,
  });
}

export function PartnershipCard({
  placement,
  className = "",
}: {
  placement: PartnershipPlacement;
  className?: string;
}) {
  const locale = useLocale();
  const t = useTranslations("Partnerships.card");
  const campaign = resolvePartnership(placement, locale);
  const impressionSent = useRef(false);

  useEffect(() => {
    if (!campaign || impressionSent.current) return;
    impressionSent.current = true;
    trackPartnershipEvent("partnership_impression", campaign.id, placement);
  }, [campaign, placement]);

  const content = (
    <div className="group flex flex-col gap-4 rounded-md border border-border bg-paper-2 p-4 transition-colors hover:border-border-strong sm:flex-row sm:items-center sm:p-5">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md border border-sage-mid bg-sage-light text-sage">
        {campaign ? (
          <Image
            src={campaign.logoSrc}
            alt={`${campaign.partnerName} logo`}
            width={44}
            height={44}
            className="h-full w-full object-contain p-1.5"
          />
        ) : (
          <Handshake size={22} aria-hidden="true" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="mb-1 font-mono text-[9px] font-medium uppercase tracking-[0.1em] text-ink-3">
          {campaign ? t("sponsoredLabel") : t("availableLabel")}
        </div>
        <div className="text-[15px] font-medium tracking-[-0.015em] text-ink">
          {campaign?.headline ?? t("houseHeadline")}
        </div>
        <p className="mt-1 max-w-[680px] text-[12px] leading-relaxed text-ink-2">
          {campaign?.description ?? t("houseDescription")}
        </p>
      </div>

      <span className="inline-flex min-h-11 sm:min-h-0 shrink-0 items-center gap-1.5 self-start rounded-md border border-border-strong px-3 py-2 text-[12px] font-medium text-ink transition-colors group-hover:bg-ink group-hover:text-paper sm:self-center">
        {campaign?.cta ?? t("houseCta")}
        <ArrowSquareOut size={14} aria-hidden="true" />
      </span>
    </div>
  );

  return (
    <aside className={className} aria-label={t("regionLabel")}>
      {campaign ? (
        <a
          href={withPartnershipAttribution(
            campaign.destinationUrl,
            campaign.id,
            placement,
          )}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            trackPartnershipEvent("partnership_click", campaign.id, placement)
          }
          aria-label={`${campaign.cta}: ${campaign.partnerName}`}
        >
          {content}
        </a>
      ) : (
        <Link href="/partners" aria-label={t("houseCta")}>
          {content}
        </Link>
      )}
    </aside>
  );
}
