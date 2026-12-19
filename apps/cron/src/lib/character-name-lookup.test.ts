import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  loadByName,
  matchCharacterIdsByName,
  type NameLookupDb,
} from "./character-name-lookup";

/** Answers the join like Postgres would: `lower(c.name) = lower(n.name)`. */
function fakeDb(stored: Record<string, string>, calls: string[][] = []) {
  const db: NameLookupDb = {
    $queryRaw: (async (_query: TemplateStringsArray, chunk: string[]) => {
      calls.push(chunk);
      return chunk.flatMap((name) =>
        Object.entries(stored)
          .filter(
            ([storedName]) => storedName.toLowerCase() === name.toLowerCase(),
          )
          .map(([, id]) => ({ name, id })),
      );
    }) as NameLookupDb["$queryRaw"],
  };
  return db;
}

describe("character name lookup", () => {
  it("matches a name whatever its casing, keyed by the name asked for", async () => {
    const db = fakeDb({ "foo bar": "id-1", "Other One": "id-2" });
    const matches = await matchCharacterIdsByName(db, [
      "Foo Bar",
      "OTHER ONE",
      "Nobody",
    ]);
    assert.deepEqual(
      [...matches],
      [
        ["Foo Bar", "id-1"],
        ["OTHER ONE", "id-2"],
      ],
    );
  });

  it("keeps the map in the order the names were asked, not the query order", async () => {
    const db: NameLookupDb = {
      $queryRaw: (async () => [
        { name: "B", id: "id-b" },
        { name: "A", id: "id-a" },
      ]) as NameLookupDb["$queryRaw"],
    };
    const matches = await matchCharacterIdsByName(db, ["A", "B"]);
    assert.deepEqual(
      [...matches],
      [
        ["A", "id-a"],
        ["B", "id-b"],
      ],
    );
  });

  it("asks nothing for no names and splits long lists", async () => {
    const calls: string[][] = [];
    const db = fakeDb({}, calls);
    assert.equal((await matchCharacterIdsByName(db, [])).size, 0);
    assert.equal(calls.length, 0);

    const names = Array.from({ length: 2_500 }, (_, index) => `name ${index}`);
    await matchCharacterIdsByName(db, [...names, ...names]);
    assert.deepEqual(
      calls.map((chunk) => chunk.length),
      [1000, 1000, 500],
    );
  });

  it("loads each character once, even when two spellings match it", async () => {
    const db = fakeDb({ "foo bar": "id-1" });
    const loaded: string[][] = [];
    const rows = await loadByName(db, ["Foo Bar", "FOO BAR"], async (ids) => {
      loaded.push(ids);
      return ids.map((id) => ({ id, label: `row ${id}` }));
    });
    assert.deepEqual(loaded, [["id-1"]]);
    assert.equal(rows.get("Foo Bar")?.label, "row id-1");
    assert.equal(rows.get("FOO BAR")?.label, "row id-1");
  });

  it("does not load anything when no name matches", async () => {
    let loads = 0;
    const rows = await loadByName(fakeDb({}), ["Nobody"], async () => {
      loads++;
      return [];
    });
    assert.equal(rows.size, 0);
    assert.equal(loads, 0);
  });
});
