import assert from "node:assert/strict";
import test from "node:test";
import {
  analyticsId,
  buildAnalyticsTraits,
  levelBucket,
} from "./analytics-traits";

test("levels group in buckets of 500, with 2000+ on top", () => {
  assert.equal(levelBucket(8), "0-499");
  assert.equal(levelBucket(499), "0-499");
  assert.equal(levelBucket(500), "500-999");
  assert.equal(levelBucket(1369), "1000-1499");
  assert.equal(levelBucket(2000), "2000+");
  assert.equal(levelBucket(3100), "2000+");
});

test("the main character is the highest level verified one", () => {
  const traits = buildAnalyticsTraits({
    verifiedCharacters: [
      { world: "Antica", vocation: "Elite Knight", level: 420 },
      { world: "Descubra", vocation: "Master Sorcerer", level: 1369 },
    ],
    pairedCompanions: 1,
    overlays: 2,
    activeParties: 0,
  });
  assert.deepEqual(traits, {
    verified_characters: 2,
    main_world: "Descubra",
    main_vocation: "Master Sorcerer",
    main_level_bucket: "1000-1499",
    has_companion: true,
    overlay_count: 2,
    party_count: 0,
  });
});

test("a user without verified characters has no main character", () => {
  const traits = buildAnalyticsTraits({
    verifiedCharacters: [],
    pairedCompanions: 0,
    overlays: 0,
    activeParties: 0,
  });
  assert.equal(traits.main_world, null);
  assert.equal(traits.main_level_bucket, null);
  assert.equal(traits.has_companion, false);
});

test("the analytics id is stable, case-blind and hides the email", async () => {
  const a = await analyticsId("Gui@Example.com ", "secret");
  const b = await analyticsId("gui@example.com", "secret");
  const other = await analyticsId("gui@example.com", "another-secret");
  assert.equal(a, b);
  assert.notEqual(a, other);
  assert.match(a, /^u_[A-Za-z0-9_-]{32}$/);
  assert.equal(a.includes("gui"), false);
});
