import assert from "node:assert/strict";
import test from "node:test";
import { probeReadiness, readinessResponse } from "./readiness";

const testUrl = process.env.TEST_DATABASE_URL;
const enabled = Boolean(testUrl);

if (testUrl && !new URL(testUrl).pathname.toLowerCase().includes("test")) {
  throw new Error(
    "Refusing to run integration tests: TEST_DATABASE_URL must name a test database",
  );
}

test("readiness returns HTTP 200 against the real PostgreSQL test database", {
  skip: !enabled,
}, async () => {
  process.env.DATABASE_URL = testUrl;
  const { prisma } = await import("@tibiarise/database");

  try {
    const result = await probeReadiness({
      query: () => prisma.$queryRawUnsafe("SELECT 1"),
    });
    const response = readinessResponse(result);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(body.status, "ready");
    assert.equal(body.database, "ok");
    assert.equal(typeof body.latencyMs, "number");
    assert.ok(body.latencyMs >= 0);
    assert.ok(body.latencyMs < 2_000);
  } finally {
    await prisma.$disconnect();
  }
});
