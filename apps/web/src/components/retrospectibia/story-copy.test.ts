import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { BADGE_ORDER, BADGE_TIER_ORDER } from "@tibiarise/shared";
import { createTranslator } from "next-intl";
import { asLocale, BADGE_NAMES, renderCard, TIER_NAMES } from "./story-copy";

for (const locale of ["pt", "en", "es", "pl"]) {
  test(`badges show their names, never their ids (${locale})`, () => {
    const messages = JSON.parse(
      readFileSync(
        new URL(`../../../dictionaries/${locale}.json`, import.meta.url),
        "utf8",
      ),
    );
    const translate = (namespace: string) =>
      createTranslator({
        locale,
        messages,
        namespace,
        onError: (error) => {
          throw error;
        },
      }) as unknown as (
        key: string,
        values?: Record<string, string | number>,
      ) => string;
    const badges = translate(BADGE_NAMES);
    const tiers = translate(TIER_NAMES);

    for (const badgeId of BADGE_ORDER) {
      for (const tier of BADGE_TIER_ORDER) {
        const copy = renderCard(
          { id: "badges", count: 1, items: [{ badgeId, tier }] },
          {
            t: translate("Retrospectibia"),
            locale: asLocale(locale),
            name: "Gui",
            world: "Antica",
            badgeName: badges,
            tierName: tiers,
          },
        );
        assert.ok(
          copy.lines[1].includes(`${badges(badgeId)} (${tiers(tier)})`),
          copy.lines[1],
        );
        assert.doesNotMatch(copy.lines[1], /_/);
      }
    }
  });
}
