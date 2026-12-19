import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

const testUrl = process.env.TEST_DATABASE_URL;
const enabled = Boolean(testUrl);

if (testUrl && !new URL(testUrl).pathname.toLowerCase().includes("test")) {
  throw new Error(
    "Refusing to run integration tests: TEST_DATABASE_URL must name a test database",
  );
}

test("former-name lookup finds a stored old name in another casing", {
  skip: !enabled,
}, async () => {
  process.env.DATABASE_URL = testUrl;
  const { prisma } = await import("@tibiarise/database");
  const { findCharacterIdByFormerName } = await import("./character-name");
  const suffix = randomUUID().slice(0, 8);
  const current = `Rename Now ${suffix}`;
  const former = `Rename Old ${suffix}`;
  const row = await prisma.character.create({
    data: {
      name: current,
      world: "Antica",
      level: 8,
      experience: 0,
      formerNames: [former],
    },
  });
  try {
    assert.equal(await findCharacterIdByFormerName(prisma, former), row.id);
    assert.equal(
      await findCharacterIdByFormerName(prisma, former.toLowerCase()),
      row.id,
    );
    assert.equal(
      await findCharacterIdByFormerName(prisma, `Missing ${suffix}`),
      null,
    );
  } finally {
    await prisma.character.delete({ where: { id: row.id } });
  }
});
