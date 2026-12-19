import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveSeedWorlds } from "./seed-worlds";

describe("resolveSeedWorlds", () => {
  it("uses SEED_WORLDS without calling the API or the database", async () => {
    let apiCalls = 0;
    let dbCalls = 0;
    const resolved = await resolveSeedWorlds({
      onlyWorlds: ["Antica"],
      fetchWorldsFromApi: async () => {
        apiCalls += 1;
        return { worlds: ["Secura"] };
      },
      loadWorldsFromDatabase: async () => {
        dbCalls += 1;
        return ["Premia"];
      },
    });

    assert.deepEqual(resolved, {
      worlds: ["Antica"],
      source: "env",
      fallbackUsed: false,
    });
    assert.equal(apiCalls, 0);
    assert.equal(dbCalls, 0);
  });

  it("uses TibiaData when /worlds succeeds", async () => {
    const resolved = await resolveSeedWorlds({
      onlyWorlds: [],
      fetchWorldsFromApi: async () => ({ worlds: ["Antica", "Secura"] }),
      loadWorldsFromDatabase: async () => ["Premia"],
    });

    assert.deepEqual(resolved, {
      worlds: ["Antica", "Secura"],
      source: "tibiadata",
      fallbackUsed: false,
    });
  });

  it("falls back to stored World rows when /worlds fails", async () => {
    const resolved = await resolveSeedWorlds({
      onlyWorlds: [],
      fetchWorldsFromApi: async () => ({
        worlds: [],
        error: { kind: "http", status: 502 },
      }),
      loadWorldsFromDatabase: async () => ["Antica", "Secura"],
    });

    assert.deepEqual(resolved, {
      worlds: ["Antica", "Secura"],
      source: "database",
      fallbackUsed: true,
      apiError: { kind: "http", status: 502 },
    });
  });

  it("keeps the failure when /worlds fails and the database has no worlds", async () => {
    const resolved = await resolveSeedWorlds({
      onlyWorlds: [],
      fetchWorldsFromApi: async () => ({
        worlds: [],
        error: { kind: "timeout" },
      }),
      loadWorldsFromDatabase: async () => [],
    });

    assert.deepEqual(resolved, {
      worlds: [],
      source: "none",
      fallbackUsed: false,
      apiError: { kind: "timeout" },
    });
  });
});
