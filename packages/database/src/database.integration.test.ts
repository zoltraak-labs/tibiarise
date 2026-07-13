import assert from "node:assert/strict";
import test from "node:test";

const testUrl = process.env.TEST_DATABASE_URL;
const enabled = Boolean(testUrl);

if (testUrl && !new URL(testUrl).pathname.toLowerCase().includes("test")) {
  throw new Error(
    "Refusing to run integration tests: TEST_DATABASE_URL must name a test database",
  );
}

test("daily snapshots enforce one dateKey per character", {
  skip: !enabled,
}, async () => {
  process.env.DATABASE_URL = testUrl;
  const { prisma } = await import("./index");
  const suffix = crypto.randomUUID();
  const character = await prisma.character.create({
    data: {
      name: `Snapshot ${suffix}`,
      world: "Antica",
      level: 10,
      experience: 100n,
    },
  });
  try {
    const data = {
      characterId: character.id,
      value: 100n,
      level: 10,
      date: "2026-07-12",
      dateKey: "2026-07-12",
    };
    await prisma.dailyExperience.create({ data });
    await assert.rejects(prisma.dailyExperience.create({ data }));
  } finally {
    await prisma.dailyExperience.deleteMany({
      where: { characterId: character.id },
    });
    await prisma.character.delete({ where: { id: character.id } });
    await prisma.$disconnect();
  }
});

test("deleting a party cascades to members, sessions, and drops", {
  skip: !enabled,
}, async () => {
  process.env.DATABASE_URL = testUrl;
  const { prisma } = await import("./index");
  const suffix = crypto.randomUUID();
  const user = await prisma.user.create({
    data: { email: `${suffix}@example.test` },
  });
  const character = await prisma.character.create({
    data: {
      name: `Cascade ${suffix}`,
      world: "Antica",
      level: 10,
      experience: 100n,
      userId: user.id,
    },
  });
  const party = await prisma.party.create({
    data: {
      name: "Test",
      createdBy: user.id,
      members: { create: { userId: user.id, characterId: character.id } },
      huntSessions: { create: { huntName: "Test" } },
      drops: { create: { itemName: "Bag" } },
    },
  });
  try {
    await prisma.party.delete({ where: { id: party.id } });
    assert.equal(
      await prisma.partyMember.count({ where: { partyId: party.id } }),
      0,
    );
    assert.equal(
      await prisma.huntSession.count({ where: { partyId: party.id } }),
      0,
    );
    assert.equal(
      await prisma.partyDrop.count({ where: { partyId: party.id } }),
      0,
    );
  } finally {
    await prisma.character.delete({ where: { id: character.id } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
  }
});
