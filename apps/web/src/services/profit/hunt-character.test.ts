import assert from "node:assert/strict";
import test from "node:test";
import type { LiveCharacterLookup } from "@/services/character/live-character-lookup";
import { findHuntCharacter } from "./hunt-character";

const character = {
  id: "char-1",
  name: "Local Knight",
  vocation: "Elite Knight",
};
const now = new Date("2026-07-16T18:00:00.000Z");
const hunt = (day: string) => new Date(`${day}T12:00:00.000Z`);

function setup(
  snapshots: { dateKey: string | null; level: number }[],
  live: LiveCharacterLookup = {
    status: "found",
    name: "Local Knight",
    level: 187,
    world: "Antica",
  },
) {
  const lookups: string[] = [];
  const deps = {
    db: {
      dailyExperience: {
        findMany: async ({
          where,
        }: {
          where: { dateKey: { gte: string; lte: string } };
        }) =>
          snapshots.filter(
            ({ dateKey }) =>
              dateKey !== null &&
              dateKey >= where.dateKey.gte &&
              dateKey <= where.dateKey.lte,
          ),
      },
    } as never,
    lookup: async (name: string) => {
      lookups.push(name);
      return live;
    },
    now,
  };
  return { deps, lookups };
}

test("the level comes from the snapshot nearest to the hunt", async () => {
  const { deps, lookups } = setup([
    { dateKey: "2026-06-08", level: 500 },
    { dateKey: "2026-06-11", level: 503 },
    { dateKey: "2026-07-16", level: 520 },
  ]);
  assert.deepEqual(
    await findHuntCharacter(character, hunt("2026-06-10"), deps),
    { characterLevel: 503, characterVocation: "Elite Knight" },
  );
  assert.deepEqual(lookups, []);
});

test("a tie keeps the snapshot from before the hunt", async () => {
  const { deps } = setup([
    { dateKey: "2026-06-09", level: 501 },
    { dateKey: "2026-06-11", level: 503 },
  ]);
  const found = await findHuntCharacter(character, hunt("2026-06-10"), deps);
  assert.equal(found.characterLevel, 501);
});

test("a recent hunt outside the highscores asks TibiaData", async () => {
  const { deps, lookups } = setup([]);
  assert.deepEqual(
    await findHuntCharacter(character, hunt("2026-07-15"), deps),
    { characterLevel: 187, characterVocation: "Elite Knight" },
  );
  assert.deepEqual(lookups, ["Local Knight"]);
});

test("an old hunt without a snapshot gets no level, not today's", async () => {
  const { deps, lookups } = setup([]);
  const found = await findHuntCharacter(character, hunt("2026-07-13"), deps);
  assert.equal(found.characterLevel, null);
  assert.deepEqual(lookups, []);
});

test("failures leave the level empty instead of blocking the save", async () => {
  const offline = setup([], { status: "unavailable" });
  assert.deepEqual(
    await findHuntCharacter(character, hunt("2026-07-16"), offline.deps),
    { characterLevel: null, characterVocation: "Elite Knight" },
  );

  const { deps } = setup([]);
  const broken = {
    ...deps,
    lookup: async () => {
      throw new Error("down");
    },
  };
  assert.deepEqual(
    await findHuntCharacter(character, hunt("2026-07-16"), broken),
    { characterLevel: null, characterVocation: "Elite Knight" },
  );
});
