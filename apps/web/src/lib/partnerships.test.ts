import assert from "node:assert/strict";
import test from "node:test";
import {
  type PartnershipCampaign,
  resolvePartnership,
  withPartnershipAttribution,
} from "./partnerships";

const campaign: PartnershipCampaign = {
  id: "tibia-trade-launch",
  partnerName: "TibiaTrade",
  logoSrc: "/partners/tibia-trade.svg",
  destinationUrl: "https://example.com/market",
  startsAt: "2026-07-01T00:00:00.000Z",
  endsAt: "2026-07-31T23:59:59.999Z",
  placements: ["home-feed"],
  locales: {
    en: {
      headline: "Trade safely",
      description: "A marketplace.",
      cta: "Visit",
    },
  },
  enabled: true,
};

test("resolves only active, localized campaigns assigned to the placement", () => {
  assert.equal(
    resolvePartnership("home-feed", "en", new Date("2026-07-12"), [campaign])
      ?.id,
    campaign.id,
  );
  assert.equal(
    resolvePartnership("world-ranking", "en", new Date("2026-07-12"), [
      campaign,
    ]),
    null,
  );
  assert.equal(
    resolvePartnership("home-feed", "pt", new Date("2026-07-12"), [campaign]),
    null,
  );
  assert.equal(
    resolvePartnership("home-feed", "en", new Date("2026-08-01"), [campaign]),
    null,
  );
});

test("rejects disabled and non-HTTPS campaigns", () => {
  assert.equal(
    resolvePartnership("home-feed", "en", new Date("2026-07-12"), [
      { ...campaign, enabled: false },
    ]),
    null,
  );
  assert.equal(
    resolvePartnership("home-feed", "en", new Date("2026-07-12"), [
      { ...campaign, destinationUrl: "http://example.com" },
    ]),
    null,
  );
});

test("adds stable campaign attribution without discarding partner parameters", () => {
  const url = new URL(
    withPartnershipAttribution(
      "https://example.com/?ref=rise",
      "launch",
      "home-feed",
    ),
  );
  assert.equal(url.searchParams.get("ref"), "rise");
  assert.equal(url.searchParams.get("utm_source"), "tibiarise");
  assert.equal(url.searchParams.get("utm_campaign"), "launch");
  assert.equal(url.searchParams.get("utm_content"), "home-feed");
});
