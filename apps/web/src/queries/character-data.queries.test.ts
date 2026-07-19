import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import { getCharacterData } from "./character-data.queries";

afterEach(() => mock.restoreAll());

describe("getCharacterData", () => {
  it("returns a profile with a non-empty character name", async () => {
    const profile = {
      character: { name: "Alice" },
      experienceTable: [],
      bestDayEver: null,
      pagination: { page: 1, pageSize: 30, total: 0, hasMore: false },
    };
    mock.method(globalThis, "fetch", async () =>
      Response.json(profile, { status: 200 }),
    );

    assert.deepEqual(await getCharacterData("Alice"), profile);
  });

  it("rejects a non-success response with its HTTP status", async () => {
    mock.method(
      globalThis,
      "fetch",
      async () => new Response(null, { status: 404 }),
    );

    await assert.rejects(
      getCharacterData("Missing"),
      /Character request failed: 404/,
    );
  });

  it("rejects JSON without a character object", async () => {
    mock.method(globalThis, "fetch", async () => Response.json({}));

    await assert.rejects(
      getCharacterData("Broken"),
      /Invalid character response/,
    );
  });

  it("rejects null JSON and an empty character name", async () => {
    mock.method(globalThis, "fetch", async () => Response.json(null));
    await assert.rejects(
      getCharacterData("Null"),
      /Invalid character response/,
    );

    mock.restoreAll();
    mock.method(globalThis, "fetch", async () =>
      Response.json({ character: { name: "" } }),
    );
    await assert.rejects(
      getCharacterData("Empty"),
      /Invalid character response/,
    );
  });
});
