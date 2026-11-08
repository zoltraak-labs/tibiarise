export const partnershipPlacements = [
  "home-feed",
  "character-progress",
  "world-ranking",
  "tools-directory",
  "loot-split-results",
  "experience-simulator-results",
  "compare-characters-results",
  "charm-finder-results",
] as const;

export type PartnershipPlacement = (typeof partnershipPlacements)[number];
export type PartnershipLocale = "en" | "pt" | "es" | "pl";

export interface PartnershipCopy {
  headline: string;
  description: string;
  cta: string;
}

export interface PartnershipCampaign {
  id: string;
  partnerName: string;
  logoSrc: string;
  destinationUrl: string;
  startsAt: string;
  endsAt: string;
  placements: PartnershipPlacement[];
  locales: Partial<Record<PartnershipLocale, PartnershipCopy>>;
  enabled: boolean;
}

export interface ResolvedPartnership extends PartnershipCopy {
  id: string;
  partnerName: string;
  logoSrc: string;
  destinationUrl: string;
}

// Campaigns are deliberately deployment-controlled in v1. Add an approved
// campaign here and place its logo in /public/partners.
export const partnershipCampaigns: PartnershipCampaign[] = [];

export function resolvePartnership(
  placement: PartnershipPlacement,
  locale: string,
  now = new Date(),
  campaigns = partnershipCampaigns,
): ResolvedPartnership | null {
  const localizedLocale = locale as PartnershipLocale;

  for (const campaign of campaigns) {
    const startsAt = new Date(campaign.startsAt);
    const endsAt = new Date(campaign.endsAt);
    const copy = campaign.locales[localizedLocale];

    if (
      !campaign.enabled ||
      !campaign.placements.includes(placement) ||
      !copy ||
      Number.isNaN(startsAt.valueOf()) ||
      Number.isNaN(endsAt.valueOf()) ||
      now < startsAt ||
      now > endsAt ||
      !campaign.destinationUrl.startsWith("https://")
    ) {
      continue;
    }

    return {
      id: campaign.id,
      partnerName: campaign.partnerName,
      logoSrc: campaign.logoSrc,
      destinationUrl: campaign.destinationUrl,
      ...copy,
    };
  }

  return null;
}

export function withPartnershipAttribution(
  destinationUrl: string,
  campaignId: string,
  placement: PartnershipPlacement,
) {
  const url = new URL(destinationUrl);
  url.searchParams.set("utm_source", "tibiarise");
  url.searchParams.set("utm_medium", "partnership");
  url.searchParams.set("utm_campaign", campaignId);
  url.searchParams.set("utm_content", placement);
  return url.toString();
}
