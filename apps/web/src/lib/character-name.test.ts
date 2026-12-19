import assert from "node:assert/strict";
import test from "node:test";
import {
  findCharacterIdByFormerName,
  findCharacterIdByName,
} from "./character-name";

test("findCharacterIdByName returns the id from the case-insensitive lookup", async () => {
  const db = {
    $queryRaw: async () => [{ id: "c1" }],
  } as never;
  assert.equal(await findCharacterIdByName(db, "gui"), "c1");
});

test("findCharacterIdByFormerName prefers the exact spelling", async () => {
  const calls: string[] = [];
  const db = {
    character: {
      findFirst: async (args: { where: { formerNames: { has: string } } }) => {
        calls.push(`exact:${args.where.formerNames.has}`);
        return { id: "exact-id" };
      },
    },
    $queryRaw: async () => {
      calls.push("scan");
      return [{ id: "scan-id" }];
    },
  } as never;
  assert.equal(await findCharacterIdByFormerName(db, "Old Name"), "exact-id");
  assert.deepEqual(calls, ["exact:Old Name"]);
});

test("findCharacterIdByFormerName matches a former name in another casing", async () => {
  const calls: string[] = [];
  const db = {
    character: {
      findFirst: async () => {
        calls.push("exact");
        return null;
      },
    },
    $queryRaw: async () => {
      calls.push("scan");
      return [{ id: "scan-id" }];
    },
  } as never;
  assert.equal(await findCharacterIdByFormerName(db, "old name"), "scan-id");
  assert.deepEqual(calls, ["exact", "scan"]);
});

test("findCharacterIdByFormerName returns null when nobody used the name", async () => {
  const db = {
    character: { findFirst: async () => null },
    $queryRaw: async () => [],
  } as never;
  assert.equal(await findCharacterIdByFormerName(db, "Nobody"), null);
});
