import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GET as getHealth } from "../health/route";
import { probeReadiness, readinessResponse } from "./readiness";

describe("operational probes", () => {
  it("returns a dynamic, no-store liveness contract without a database", async () => {
    const response = getHealth();
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(body.status, "ok");
    assert.equal(body.service, "web");
    assert.equal(typeof body.timestamp, "string");
    assert.equal(Number.isNaN(Date.parse(body.timestamp)), false);
  });

  it("reports successful database access and clears the timeout", async () => {
    let cleared = false;
    const result = await probeReadiness({
      query: async () => 1,
      now: (() => {
        const values = [100, 117];
        return () => values.shift() ?? 117;
      })(),
      clearTimer: (timer) => {
        cleared = true;
        clearTimeout(timer);
      },
    });
    const response = readinessResponse(result);

    assert.deepEqual(await response.json(), {
      status: "ready",
      database: "ok",
      latencyMs: 17,
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(cleared, true);
  });

  it("sanitizes database rejection and clears the timeout", async () => {
    let cleared = false;
    const result = await probeReadiness({
      query: async () => {
        throw new Error("password=database-secret");
      },
      clearTimer: (timer) => {
        cleared = true;
        clearTimeout(timer);
      },
    });
    const response = readinessResponse(result);

    assert.deepEqual(await response.json(), {
      status: "not_ready",
      database: "unavailable",
    });
    assert.equal(response.status, 503);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(cleared, true);
  });

  it("enforces a real timeout and returns a sanitized 503", async () => {
    const startedAt = Date.now();
    const result = await probeReadiness({
      query: () => new Promise(() => undefined),
      timeoutMs: 10,
    });
    const elapsedMs = Date.now() - startedAt;
    const response = readinessResponse(result);

    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), {
      status: "not_ready",
      database: "unavailable",
    });
    assert.ok(elapsedMs >= 8, `probe resolved too early after ${elapsedMs}ms`);
    assert.ok(
      elapsedMs < 1_000,
      `probe resolved too late after ${elapsedMs}ms`,
    );
  });
});
