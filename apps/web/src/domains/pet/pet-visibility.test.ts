import assert from "node:assert/strict";
import test from "node:test";
import { getProfilePet, loadPublicPets, type PetPlace } from "./pet-state";

type PetWhere = Record<string, unknown>;

/** A db double that records the pet query and answers with no pets. */
function fakeDb() {
  const queries: PetWhere[] = [];
  const db = {
    pet: {
      findMany: async (args: { where: PetWhere }) => {
        queries.push(args.where);
        return [];
      },
    },
    character: {
      findFirst: async () => ({ id: "c1", userId: "u1" }),
    },
    characterAchievement: { findMany: async () => [] },
  };
  return { db: db as never, queries };
}

const FLAG_BY_PLACE: Record<PetPlace, string> = {
  profile: "showOnProfile",
  party: "showInParty",
  riseCard: "showOnRiseCard",
  overlay: "showOnOverlay",
};

test("a pet is only public when hatched, not hidden and allowed in that place", async () => {
  for (const [place, flag] of Object.entries(FLAG_BY_PLACE)) {
    const { db, queries } = fakeDb();
    await loadPublicPets(db, ["u1"], place as PetPlace);
    assert.equal(queries.length, 1, place);
    assert.equal(queries[0].hidden, false, place);
    assert.equal(queries[0][flag], true, `${place} filters on ${flag}`);
    assert.deepEqual(queries[0].hatchedAt, { not: null }, place);
  }
});

test("the profile query never asks for a pet when there are no users", async () => {
  const { db, queries } = fakeDb();
  assert.equal((await loadPublicPets(db, [], "profile")).size, 0);
  assert.equal(queries.length, 0);
});

test("the public profile pet comes from the profile place only", async () => {
  const { db, queries } = fakeDb();
  assert.equal(await getProfilePet(db, "Someone"), null);
  assert.equal(queries.length, 1);
  assert.equal(queries[0].showOnProfile, true);
  assert.equal(queries[0].hidden, false);
});
