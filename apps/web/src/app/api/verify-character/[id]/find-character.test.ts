import assert from "node:assert/strict";
import test from "node:test";
import { findCharacterForVerification } from "./find-character";

type Row = { id: string; world?: string };

/**
 * `raw` feeds the two $queryRaw lookups (ids) in call order; `byId` is what
 * the follow-up findMany by id returns.
 */
function fakeDb(rows: {
  unique?: unknown;
  many?: unknown[][];
  raw?: { id: string }[][];
  byId?: Row[];
}) {
  const calls: string[] = [];
  const idLoads: string[][] = [];
  const many = [...(rows.many ?? [])];
  const raw = [...(rows.raw ?? [])];
  const db = {
    character: {
      findUnique: async () => {
        calls.push("unique");
        return rows.unique ?? null;
      },
      findMany: async (args: {
        where: { id?: { in: string[] }; name?: { in?: string[] } };
      }) => {
        if (args.where.id) {
          calls.push("byId");
          idLoads.push(args.where.id.in);
          return (rows.byId ?? []).filter((row) =>
            args.where.id?.in.includes(row.id),
          );
        }
        calls.push("formerExact");
        return many.shift() ?? [];
      },
    },
    $queryRaw: async () => {
      calls.push("raw");
      return raw.shift() ?? [];
    },
  } as never;
  return { db, calls, idLoads };
}

const input = { name: "Knight", world: "Antica", formerNames: [] as string[] };

function captureLogs() {
  const logs: string[] = [];
  const original = console.info;
  console.info = (message: string) => logs.push(message);
  return { logs, restore: () => (console.info = original) };
}

test("exact name hit skips the insensitive query", async () => {
  const row = { id: "1" };
  const { db, calls } = fakeDb({ unique: row });
  assert.equal(await findCharacterForVerification(db, input), row);
  assert.deepEqual(calls, ["unique"]);
});

test("exact name miss falls back to the insensitive query", async () => {
  const row = { id: "2" };
  const { db, calls } = fakeDb({ raw: [[{ id: "2" }]], byId: [row] });
  assert.equal(await findCharacterForVerification(db, input), row);
  assert.deepEqual(calls, ["unique", "raw", "byId"]);
});

test("no match anywhere returns null without loading rows", async () => {
  const { db, calls } = fakeDb({});
  assert.equal(await findCharacterForVerification(db, input), null);
  assert.deepEqual(calls, ["unique", "raw"]);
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
  assert.ok(!calls.includes("raw"));
});

test("insensitive current name runs before insensitive former names", async () => {
  const row = { id: "e" };
  const { db, calls } = fakeDb({
    many: [[]],
    raw: [[{ id: "e" }]],
    byId: [row],
  });
  const found = await findCharacterForVerification(db, {
    ...input,
    formerNames: ["Old"],
  });
  assert.equal(found, row);
  assert.deepEqual(calls, ["unique", "formerExact", "raw", "byId"]);
});

test("former names fall back to insensitive only when exact is empty, preferring the current world", async () => {
  const other = { id: "c", world: "Other" };
  const current = { id: "f", world: "Antica" };
  const { db, calls, idLoads } = fakeDb({
    many: [[]],
    raw: [[], [{ id: "c" }, { id: "f" }]],
    byId: [other, current],
  });
  const found = await findCharacterForVerification(db, {
    ...input,
    formerNames: ["Old"],
  });
  assert.equal(found, current);
  assert.deepEqual(calls, ["unique", "formerExact", "raw", "raw", "byId"]);
  assert.deepEqual(idLoads, [["c", "f"]]);
});

test("logs a timing line for each step that ran", async () => {
  const { logs, restore } = captureLogs();
  try {
    const { db } = fakeDb({ many: [[]] });
    await findCharacterForVerification(db, { ...input, formerNames: ["Old"] });
  } finally {
    restore();
  }
  const steps = logs.map(
    (line) =>
      /^\[verify-character\] (\w+) \d+ms character=Knight$/.exec(line)?.[1],
  );
  assert.deepEqual(steps, [
    "exactName",
    "exactFormer",
    "insensitiveName",
    "insensitiveFormer",
  ]);
});
