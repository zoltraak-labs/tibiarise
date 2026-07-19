import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getPoolConfig, getPoolOptions } from "./pool-config";

describe("PostgreSQL pool configuration", () => {
  it("uses finite serverless-safe defaults", () => {
    assert.deepEqual(getPoolConfig({}), {
      max: 5,
      connectionTimeoutMillis: 10_000,
      idleTimeoutMillis: 30_000,
    });
  });

  it("accepts valid positive integer overrides", () => {
    assert.deepEqual(
      getPoolConfig({
        DATABASE_POOL_MAX: "8",
        DATABASE_POOL_CONNECTION_TIMEOUT_MS: "15000",
        DATABASE_POOL_IDLE_TIMEOUT_MS: "45000",
      }),
      {
        max: 8,
        connectionTimeoutMillis: 15_000,
        idleTimeoutMillis: 45_000,
      },
    );
  });

  it("falls back for invalid, zero, negative, fractional, or padded values", () => {
    assert.deepEqual(
      getPoolConfig({
        DATABASE_POOL_MAX: "0",
        DATABASE_POOL_CONNECTION_TIMEOUT_MS: "-1",
        DATABASE_POOL_IDLE_TIMEOUT_MS: " 30000 ",
      }),
      {
        max: 5,
        connectionTimeoutMillis: 10_000,
        idleTimeoutMillis: 30_000,
      },
    );
    assert.equal(getPoolConfig({ DATABASE_POOL_MAX: "2.5" }).max, 5);
  });

  it("falls back when an override exceeds its operational bound", () => {
    assert.deepEqual(
      getPoolConfig({
        DATABASE_POOL_MAX: "51",
        DATABASE_POOL_CONNECTION_TIMEOUT_MS: "300001",
        DATABASE_POOL_IDLE_TIMEOUT_MS: "999999",
      }),
      {
        max: 5,
        connectionTimeoutMillis: 10_000,
        idleTimeoutMillis: 30_000,
      },
    );
  });

  it("builds the exact options consumed by the pg Pool adapter", () => {
    assert.deepEqual(
      getPoolOptions({
        DATABASE_URL: "postgresql://pool.example/tibiarise",
        DATABASE_POOL_MAX: "7",
        DATABASE_POOL_CONNECTION_TIMEOUT_MS: "12000",
        DATABASE_POOL_IDLE_TIMEOUT_MS: "45000",
      }),
      {
        connectionString: "postgresql://pool.example/tibiarise",
        max: 7,
        connectionTimeoutMillis: 12_000,
        idleTimeoutMillis: 45_000,
      },
    );
  });
});
