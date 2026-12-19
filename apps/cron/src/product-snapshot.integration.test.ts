import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

const testUrl = process.env.TEST_DATABASE_URL;

if (testUrl && !new URL(testUrl).pathname.toLowerCase().includes("test")) {
  throw new Error(
    "Refusing to run integration tests: TEST_DATABASE_URL must name a test database",
  );
}

test("the snapshot counts accounts, devices, overlays and active days", {
  skip: !testUrl,
}, async () => {
  process.env.DATABASE_URL = testUrl;
  const { prisma } = await import("@tibiarise/database");
  const { collectProductSnapshot } = await import("./product-snapshot");

  // The job counts the whole database. Other integration files used to run
  // against the same Postgres at the same time and change these totals.
  const before = await collectProductSnapshot();
  const suffix = randomUUID().slice(0, 8);
  const user = await prisma.user.create({
    data: { email: `snapshot-${suffix}@example.test`, analyticsConsent: true },
  });
  try {
    await prisma.productActiveDay.createMany({
      data: [
        { userId: user.id, surface: "companion", day: new Date() },
        { userId: user.id, surface: "overlay", day: new Date() },
      ],
    });
    const after = await collectProductSnapshot();
    assert.equal(after.users_total, before.users_total + 1);
    assert.equal(after.users_new_1d, before.users_new_1d + 1);
    assert.equal(
      after.users_analytics_consented,
      before.users_analytics_consented + 1,
    );
    assert.equal(
      after.companion_users_active_7d,
      before.companion_users_active_7d + 1,
    );
    assert.equal(
      after.overlay_users_active_30d,
      before.overlay_users_active_30d + 1,
    );
  } finally {
    await prisma.user.delete({ where: { id: user.id } });
  }
});
