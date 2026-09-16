import assert from "node:assert/strict";
import { test } from "node:test";
import { allocatePublicPartySlug, slugifyPartyName } from "./public-party-slug";

const noSlugsTaken = async () => [];

test("strips accents and punctuation from a party name", () => {
  assert.equal(slugifyPartyName("Irmãos do Café!"), "irmaos-do-cafe");
  assert.equal(slugifyPartyName("  Team   Alpha  "), "team-alpha");
});

test("returns an empty slug when a name carries no usable characters", () => {
  assert.equal(slugifyPartyName("🔥🔥🔥"), "");
});

test("uses the readable slug when it is free", async () => {
  assert.equal(
    await allocatePublicPartySlug(noSlugsTaken, "Amigos", "party-id"),
    "amigos",
  );
});

test("falls back to the party id when the name slugifies to nothing", async () => {
  assert.equal(
    await allocatePublicPartySlug(noSlugsTaken, "🔥", "party-id"),
    "party-id",
  );
});

test("suffixes the slug when the readable one is taken", async () => {
  const taken = async () => ["amigos"];

  assert.equal(
    await allocatePublicPartySlug(taken, "Amigos", "party-id"),
    "amigos-2",
  );
});

test("skips suffixes that are already in use", async () => {
  const taken = async () => ["amigos", "amigos-2", "amigos-3"];

  assert.equal(
    await allocatePublicPartySlug(taken, "Amigos", "party-id"),
    "amigos-4",
  );
});

test("ignores unrelated slugs that merely share the prefix", async () => {
  const taken = async () => ["amigos-do-peito"];

  assert.equal(
    await allocatePublicPartySlug(taken, "Amigos", "party-id"),
    "amigos",
  );
});

test("only asks for slugs sharing the generated base", async () => {
  const requested: string[] = [];
  const taken = async (base: string) => {
    requested.push(base);
    return [];
  };

  await allocatePublicPartySlug(taken, "Irmãos do Café!", "party-id");

  assert.deepEqual(requested, ["irmaos-do-cafe"]);
});
