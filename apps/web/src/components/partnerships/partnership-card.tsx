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

const LINK_CLASS =
  "lift block rounded-[24px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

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
    <div className="group flex flex-col gap-4 rounded-[24px] border-[1.5px] border-dashed border-ink-4 p-4 transition-colors hover:border-ink-3 sm:flex-row sm:items-center sm:px-[22px] sm:py-[18px]">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-paper-4 text-ink-2">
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
        <div className="mb-1 inline-block rounded-full bg-paper-4 px-2 py-[3px] text-[11px] font-medium uppercase tracking-[0.08em] text-ink-2">
          {campaign ? t("sponsoredLabel") : t("availableLabel")}
        </div>
        <div className="text-[15px] font-medium tracking-[-0.015em] text-ink">
          {campaign?.headline ?? t("houseHeadline")}
        </div>
        <p className="mt-1 max-w-[680px] text-[12px] leading-relaxed text-ink-2">
          {campaign?.description ?? t("houseDescription")}
        </p>
      </div>

      <span className="inline-flex min-h-11 shrink-0 items-center gap-1.5 self-start rounded-full bg-paper-4 px-4 py-2 text-[13px] font-medium text-ink transition-colors group-hover:bg-ink group-hover:text-paper sm:self-center">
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
          className={LINK_CLASS}
          onClick={() =>
            trackPartnershipEvent("partnership_click", campaign.id, placement)
          }
          aria-label={`${campaign.cta}: ${campaign.partnerName}`}
        >
          {content}
        </a>
      ) : (
        <Link
          href="/partners"
          aria-label={t("houseCta")}
          className={LINK_CLASS}
        >
          {content}
        </Link>
      )}
    </aside>
  );
}
