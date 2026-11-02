import assert from "node:assert/strict";
import test from "node:test";
import { findCharacterForVerification } from "./find-character";

function fakeDb(rows: {
  unique?: unknown;
  first?: unknown;
  many?: unknown[][];
}) {
  const calls: string[] = [];
  const many = [...(rows.many ?? [])];
  const db = {
    character: {
      findUnique: async () => {
        calls.push("unique");
        return rows.unique ?? null;
      },
      findFirst: async () => {
        calls.push("insensitive");
        return rows.first ?? null;
      },
      findMany: async (args: { where: { name?: { in?: string[] } } }) => {
        calls.push(args.where.name?.in ? "formerExact" : "formerInsensitive");
        return many.shift() ?? [];
      },
    },
  } as never;
  return { db, calls };
}

const input = { name: "Knight", world: "Antica", formerNames: [] as string[] };

test("exact name hit skips the insensitive query", async () => {
  const row = { id: "1" };
  const { db, calls } = fakeDb({ unique: row });
  assert.equal(await findCharacterForVerification(db, input), row);
  assert.deepEqual(calls, ["unique"]);
});

test("exact name miss falls back to the insensitive query", async () => {
  const row = { id: "2" };
  const { db, calls } = fakeDb({ first: row });
  assert.equal(await findCharacterForVerification(db, input), row);
  assert.deepEqual(calls, ["unique", "insensitive"]);
});

test("former names are not queried when the character is found", async () => {
  const { db, calls } = fakeDb({ unique: { id: "1" } });
  await findCharacterForVerification(db, { ...input, formerNames: ["Old"] });
  assert.deepEqual(calls, ["unique"]);
});

test("exact former names hit first, preferring the current world", async () => {
  const other = { id: "a", world: "Other" };
  const current = { id: "b", world: "Antica" };
  const { db, calls } = fakeDb({ many: [[other, current]] });
  const found = await findCharacterForVerification(db, {
    ...input,
    formerNames: ["Old"],
  });
  assert.equal(found, current);
  assert.deepEqual(calls, ["unique", "formerExact"]);
});

test("only the former name exists: no insensitive query runs", async () => {
  const row = { id: "d", world: "Antica" };
  const { db, calls } = fakeDb({ many: [[row]] });
  const found = await findCharacterForVerification(db, {
    ...input,
    formerNames: ["Old"],
  });
  assert.equal(found, row);
  assert.ok(!calls.some((c) => c.includes("nsensitive")));
});

test("insensitive current name runs before insensitive former names", async () => {
  const row = { id: "e" };
  const { db, calls } = fakeDb({ first: row, many: [[]] });
  const found = await findCharacterForVerification(db, {
    ...input,
    formerNames: ["Old"],
  });
  assert.equal(found, row);
  assert.deepEqual(calls, ["unique", "formerExact", "insensitive"]);
});

test("former names fall back to insensitive only when exact is empty", async () => {
  const row = { id: "c", world: "Other" };
  const { db, calls } = fakeDb({ many: [[], [row]] });
  const found = await findCharacterForVerification(db, {
    ...input,
    formerNames: ["Old"],
  });
  assert.equal(found, row);
  assert.deepEqual(calls, [
    "unique",
    "formerExact",
    "insensitive",
    "formerInsensitive",
  ]);
});
