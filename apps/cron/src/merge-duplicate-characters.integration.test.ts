import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

const testUrl = process.env.TEST_DATABASE_URL;

if (testUrl && !new URL(testUrl).pathname.toLowerCase().includes("test")) {
  throw new Error(
    "Refusing to run integration tests: TEST_DATABASE_URL must name a test database",
  );
}

const quiet = () => {};

async function setup() {
  process.env.DATABASE_URL = testUrl;
  const { prisma } = await import("@tibiarise/database");
  const { Pool } = await import("pg");
  const { mergeDuplicateCharacters } = await import(
    "./merge-duplicate-characters"
  );
  const { matchCharacterIdsByName } = await import(
    "./lib/character-name-lookup"
  );
  const pool = new Pool({ connectionString: testUrl, max: 2 });
  return { prisma, pool, mergeDuplicateCharacters, matchCharacterIdsByName };
}

/**
 * The unique index on lower(name) makes duplicates impossible, so the tests
 * drop it to build the legacy state and put it back after merging.
 */
async function withoutLowerIndex<T>(
  pool: { query: (sql: string) => Promise<unknown> },
  body: () => Promise<T>,
): Promise<T> {
  await pool.query(`DROP INDEX IF EXISTS "Character_name_lower_key"`);
  try {
    return await body();
  } finally {
    await pool.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "Character_name_lower_key" ON "Character" (lower("name"))`,
    );
  }
}

const day = (index: number) => `2026-03-${String(index).padStart(2, "0")}`;

test("merge-duplicates joins the rows of one character and survives re-runs", {
  skip: !testUrl,
}, async () => {
  const { prisma, pool, mergeDuplicateCharacters } = await setup();
  const suffix = randomUUID().slice(0, 8);
  const lower = `merge case ${suffix}`;
  const mixed = `Merge Case ${suffix}`;
  const user = await prisma.user.create({
    data: { email: `merge-${suffix}@example.test` },
  });
  const otherUser = await prisma.user.create({
    data: { email: `merge-other-${suffix}@example.test` },
  });

  try {
    await withoutLowerIndex(pool, async () => {
      // The owner typed the name in lower case; the cron stored TibiaData's.
      const owned = await prisma.character.create({
        data: {
          name: lower,
          world: "Antica",
          level: 100,
          experience: BigInt(1_000),
          userId: user.id,
          verified: true,
          formerNames: ["old name"],
        },
      });
      const cron = await prisma.character.create({
        data: {
          name: mixed,
          world: "Antica",
          level: 120,
          experience: BigInt(2_000),
          activeDays: 40,
          formerNames: [`MERGE CASE ${suffix}`, "older name"],
        },
      });

      await prisma.dailyCharacterLevel.createMany({
        data: [
          {
            characterId: owned.id,
            dateKey: day(1),
            level: 9,
            observedAt: new Date(day(1)),
          },
          {
            characterId: cron.id,
            dateKey: day(1),
            level: 8,
            observedAt: new Date(+new Date(day(1)) + 1000),
          },
        ],
      });
      const snapshot = (
        characterId: string,
        dateKey: string,
        value: number,
        observedAt: string,
      ) => ({
        characterId,
        dateKey,
        date: `${dateKey}T10:00:00.000Z`,
        value: BigInt(value),
        level: 100,
        observedAt: new Date(observedAt),
      });
      await prisma.dailyExperience.createMany({
        data: [
          // Same cycle on both rows: the later observation (the cron's) wins.
          snapshot(owned.id, day(1), 111, "2026-03-01T09:00:00Z"),
          snapshot(cron.id, day(1), 222, "2026-03-01T09:30:00Z"),
          // Only the owner's row has this one.
          snapshot(owned.id, day(2), 333, "2026-03-02T09:00:00Z"),
          // Only the cron row has this one.
          snapshot(cron.id, day(3), 444, "2026-03-03T09:00:00Z"),
          // Same cycle again, but the owner's observation is the later one.
          snapshot(owned.id, day(4), 555, "2026-03-04T09:45:00Z"),
          snapshot(cron.id, day(4), 666, "2026-03-04T09:00:00Z"),
        ],
      });
      // A legacy row without a dateKey in a cycle the other row also has.
      await prisma.dailyExperience.create({
        data: {
          characterId: owned.id,
          dateKey: null,
          date: `${day(3)}T08:00:00.000Z`,
          value: BigInt(1),
          level: 100,
          observedAt: new Date("2026-03-03T08:00:00Z"),
        },
      });

      await prisma.characterImage.createMany({
        data: [
          {
            characterId: owned.id,
            kind: "avatar",
            width: 1,
            height: 1,
            storageKey: `owned-avatar-${suffix}`,
          },
          {
            characterId: cron.id,
            kind: "avatar",
            width: 1,
            height: 1,
            storageKey: `cron-avatar-${suffix}`,
          },
          {
            characterId: cron.id,
            kind: "banner",
            width: 1,
            height: 1,
            storageKey: `cron-banner-${suffix}`,
          },
        ],
      });
      await prisma.characterAchievement.createMany({
        data: [
          { characterId: owned.id, badgeId: `badge-a-${suffix}`, bestValue: 5 },
          { characterId: cron.id, badgeId: `badge-a-${suffix}`, bestValue: 9 },
          { characterId: cron.id, badgeId: `badge-b-${suffix}`, bestValue: 1 },
        ],
      });
      const sameInstant = new Date("2026-03-05T12:00:00Z");
      await prisma.characterEvent.createMany({
        data: [
          { characterId: owned.id, type: "LEVEL_UP", occurredAt: sameInstant },
          { characterId: cron.id, type: "LEVEL_UP", occurredAt: sameInstant },
          {
            characterId: cron.id,
            type: "ACHIEVEMENT",
            occurredAt: sameInstant,
          },
        ],
      });
      const entry = (characterId: string, sessionKey: string | null) => ({
        characterId,
        profit: BigInt(10),
        preyCardsUsed: 0,
        boostsValue: 0,
        tibiaCoinValue: BigInt(0),
        sessionKey,
      });
      await prisma.profitEntry.createMany({
        data: [
          entry(owned.id, `key-1-${suffix}`),
          entry(cron.id, `key-1-${suffix}`),
          entry(cron.id, `key-2-${suffix}`),
          entry(cron.id, null),
          entry(owned.id, null),
        ],
      });
      const party = await prisma.party.create({
        data: { name: `Party ${suffix}`, createdBy: user.id },
      });
      const otherParty = await prisma.party.create({
        data: { name: `Other ${suffix}`, createdBy: user.id },
      });
      await prisma.partyMember.createMany({
        data: [
          { partyId: party.id, userId: user.id, characterId: owned.id },
          {
            partyId: party.id,
            userId: otherUser.id,
            characterId: cron.id,
            isLeader: true,
          },
          {
            partyId: otherParty.id,
            userId: otherUser.id,
            characterId: cron.id,
          },
        ],
      });
      const overlay = await prisma.overlayConfig.create({
        data: {
          userId: user.id,
          characterId: cron.id,
          token: `token-${suffix}`,
        },
      });

      await prisma.weeklyCharacterRange.create({
        data: {
          characterId: cron.id,
          weekStart: day(1),
          asOfKey: day(2),
          computedAt: new Date(),
          weeklyXp: -10n,
          characterBar: 12,
          distribution: Array(24).fill(0),
          level: 120,
          bandPct: 20,
          anyVocation: false,
          cohortSize: 10,
          insufficient: true,
        },
      });

      // Dry run reports and writes nothing.
      const dry = await mergeDuplicateCharacters({
        pool,
        only: [lower],
        log: quiet,
      });
      assert.equal(dry.apply, false);
      assert.equal(dry.groups, 1);
      assert.equal(dry.merged, 0);
      assert.equal(dry.details[0].survivor.id, owned.id);
      assert.equal(dry.details[0].absorbedRows.DailyExperience, 3);
      assert.equal(
        await prisma.character.count({
          where: { id: { in: [owned.id, cron.id] } },
        }),
        2,
      );

      const result = await mergeDuplicateCharacters({
        pool,
        apply: true,
        only: [lower],
        log: quiet,
      });
      assert.equal(result.success, true);
      assert.equal(result.merged, 1);
      assert.equal(result.remainingDuplicateNames, 0);
      assert.deepEqual(result.droppedStorageKeys, [`cron-avatar-${suffix}`]);

      // The owner's row survives with the best of both.
      const characters = await prisma.character.findMany({
        where: { id: { in: [owned.id, cron.id] } },
      });
      assert.equal(characters.length, 1);
      const [survivor] = characters;
      assert.equal(survivor.id, owned.id);
      assert.equal(
        (
          await prisma.dailyCharacterLevel.findFirstOrThrow({
            where: { characterId: owned.id },
          })
        ).level,
        8,
      );
      assert.equal(survivor.userId, user.id);
      assert.equal(survivor.level, 120);
      assert.equal(survivor.experience, BigInt(2_000));
      const week = await prisma.weeklyCharacterRange.findFirstOrThrow({
        where: { characterId: owned.id },
      });
      assert.equal(week.weeklyXp, -10n);
      assert.equal(survivor.activeDays, 40);
      assert.deepEqual([...survivor.formerNames].sort(), [
        "old name",
        "older name",
      ]);

      // One snapshot per cycle, the later observation of each.
      const snapshots = await prisma.dailyExperience.findMany({
        where: { characterId: owned.id },
        orderBy: { date: "asc" },
      });
      assert.deepEqual(
        snapshots.map((row) => [row.dateKey, Number(row.value)]),
        [
          [day(1), 222],
          [day(2), 333],
          [day(3), 444],
          [day(4), 555],
        ],
      );
      assert.equal(
        await prisma.dailyExperience.count({ where: { characterId: cron.id } }),
        0,
      );

      const images = await prisma.characterImage.findMany({
        where: { characterId: owned.id },
        orderBy: { kind: "asc" },
      });
      assert.deepEqual(
        images.map((image) => image.storageKey),
        [`owned-avatar-${suffix}`, `cron-banner-${suffix}`],
      );

      const achievements = await prisma.characterAchievement.findMany({
        where: { characterId: owned.id },
        orderBy: { badgeId: "asc" },
      });
      assert.deepEqual(
        achievements.map((a) => [a.badgeId, Number(a.bestValue)]),
        [
          [`badge-a-${suffix}`, 9],
          [`badge-b-${suffix}`, 1],
        ],
      );

      assert.equal(
        await prisma.characterEvent.count({ where: { characterId: owned.id } }),
        2,
      );
      // key-1 once, key-2, and the two entries without a key.
      assert.equal(
        await prisma.profitEntry.count({ where: { characterId: owned.id } }),
        4,
      );

      const members = await prisma.partyMember.findMany({
        where: { characterId: owned.id },
        orderBy: { partyId: "asc" },
      });
      assert.equal(members.length, 2);
      const inParty = members.find((member) => member.partyId === party.id);
      // The survivor's membership stays and inherits the leader flag.
      assert.equal(inParty?.userId, user.id);
      assert.equal(inParty?.isLeader, true);

      assert.equal(
        (
          await prisma.overlayConfig.findUniqueOrThrow({
            where: { id: overlay.id },
          })
        ).characterId,
        owned.id,
      );

      // A second run finds nothing.
      const again = await mergeDuplicateCharacters({
        pool,
        apply: true,
        only: [lower],
        log: quiet,
      });
      assert.equal(again.groups, 0);
      assert.equal(again.success, true);
    });
  } finally {
    const characters = await prisma.character.findMany({
      where: { name: { in: [lower, mixed] } },
      select: { id: true },
    });
    const ids = characters.map((c) => c.id);
    await prisma.overlayConfig.deleteMany({
      where: { characterId: { in: ids } },
    });
    await prisma.partyMember.deleteMany({
      where: { characterId: { in: ids } },
    });
    await prisma.party.deleteMany({ where: { createdBy: user.id } });
    await prisma.profitEntry.deleteMany({
      where: { characterId: { in: ids } },
    });
    await prisma.dailyExperience.deleteMany({
      where: { characterId: { in: ids } },
    });
    await prisma.character.deleteMany({ where: { id: { in: ids } } });
    await prisma.user.deleteMany({
      where: { id: { in: [user.id, otherUser.id] } },
    });
    await pool.end();
  }
});

test("merge-duplicates skips rows owned by two different users", {
  skip: !testUrl,
}, async () => {
  const { prisma, pool, mergeDuplicateCharacters } = await setup();
  const suffix = randomUUID().slice(0, 8);
  const lower = `owner clash ${suffix}`;
  const users = await Promise.all(
    ["a", "b"].map((tag) =>
      prisma.user.create({
        data: { email: `clash-${tag}-${suffix}@example.test` },
      }),
    ),
  );
  try {
    await withoutLowerIndex(pool, async () => {
      for (const [index, user] of users.entries()) {
        await prisma.character.create({
          data: {
            name: index === 0 ? lower : lower.toUpperCase(),
            world: "Antica",
            level: 10,
            experience: BigInt(10),
            userId: user.id,
          },
        });
      }
      // The unique index cannot be rebuilt while the clash exists, so the
      // test removes it before the index comes back.
      const result = await mergeDuplicateCharacters({
        pool,
        apply: true,
        only: [lower],
        log: quiet,
      });
      assert.equal(result.skippedOwnerConflicts, 1);
      assert.equal(result.merged, 0);
      assert.equal(result.success, true);
      assert.equal(
        await prisma.character.count({
          where: { name: { in: [lower, lower.toUpperCase()] } },
        }),
        2,
      );
      await prisma.character.deleteMany({
        where: { name: { in: [lower, lower.toUpperCase()] } },
      });
    });
  } finally {
    await prisma.character.deleteMany({
      where: { name: { in: [lower, lower.toUpperCase()] } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: users.map((u) => u.id) } },
    });
    await pool.end();
  }
});

test("a group that fails to merge is reported and changes nothing", {
  skip: !testUrl,
}, async () => {
  const { prisma, pool, mergeDuplicateCharacters } = await setup();
  const suffix = randomUUID().slice(0, 8);
  const lower = `rollback ${suffix}`;
  try {
    await withoutLowerIndex(pool, async () => {
      const [first, second] = await Promise.all(
        [lower, lower.toUpperCase()].map((name) =>
          prisma.character.create({
            data: { name, world: "Antica", level: 10, experience: BigInt(10) },
          }),
        ),
      );
      await prisma.dailyExperience.create({
        data: {
          characterId: second.id,
          dateKey: day(9),
          date: `${day(9)}T10:00:00.000Z`,
          value: BigInt(1),
          level: 10,
        },
      });
      // A date the conflict ranking cannot parse makes the group fail.
      await prisma.dailyExperience.createMany({
        data: [
          {
            characterId: first.id,
            dateKey: day(10),
            date: "not a date",
            value: BigInt(1),
            level: 10,
          },
          {
            characterId: second.id,
            dateKey: day(10),
            date: "not a date",
            value: BigInt(1),
            level: 10,
          },
        ],
      });

      const result = await mergeDuplicateCharacters({
        pool,
        apply: true,
        only: [lower],
        log: quiet,
      });
      assert.equal(result.failed, 1);
      assert.equal(result.success, false);
      assert.equal(
        await prisma.character.count({
          where: { id: { in: [first.id, second.id] } },
        }),
        2,
      );
      assert.equal(
        await prisma.dailyExperience.count({
          where: { characterId: second.id },
        }),
        2,
      );
      await prisma.dailyExperience.deleteMany({
        where: { characterId: { in: [first.id, second.id] } },
      });
      await prisma.character.deleteMany({
        where: { id: { in: [first.id, second.id] } },
      });
    });
  } finally {
    await pool.end();
  }
});

test("name lookup ignores case and the unique index rejects a second casing", {
  skip: !testUrl,
}, async () => {
  const { prisma, pool, matchCharacterIdsByName } = await setup();
  const suffix = randomUUID().slice(0, 8);
  const stored = `Lookup Case ${suffix}`;
  try {
    const character = await prisma.character.create({
      data: {
        name: stored,
        world: "Antica",
        level: 10,
        experience: BigInt(10),
      },
    });
    const matches = await matchCharacterIdsByName(prisma, [
      stored.toLowerCase(),
      stored.toUpperCase(),
      `Missing ${suffix}`,
    ]);
    assert.equal(matches.size, 2);
    assert.equal(matches.get(stored.toLowerCase()), character.id);
    assert.equal(matches.get(stored.toUpperCase()), character.id);
    assert.equal(matches.has(`Missing ${suffix}`), false);

    await assert.rejects(
      prisma.character.create({
        data: {
          name: stored.toLowerCase(),
          world: "Antica",
          level: 10,
          experience: BigInt(10),
        },
      }),
      /Unique constraint/,
    );
    // skipDuplicates (what the cron uses) skips it instead of inserting.
    const created = await prisma.character.createMany({
      data: [
        {
          name: stored.toUpperCase(),
          world: "Antica",
          level: 1,
          experience: BigInt(1),
        },
      ],
      skipDuplicates: true,
    });
    assert.equal(created.count, 0);
  } finally {
    await prisma.character.deleteMany({
      where: { name: { equals: stored, mode: "insensitive" } },
    });
    await pool.end();
  }
});
