import assert from "node:assert/strict";
import test from "node:test";
import {
  HuntSessionValidationError,
  persistHuntSession,
} from "./persist-hunt-session";

const rawSession = `Session data: From 2026-07-16, 10:00:00 to 2026-07-16, 11:00:00
Session: 01:00h
Loot Type: Leader
Loot: 600
Supplies: 200
Balance: 400
Boleight
Loot: 600
Supplies: 200
Balance: 400
Damage: 800
Healing: 200`;

test("persists the canonical mapping in the hunt session create payload", async () => {
  const calls: unknown[] = [];
  const result = await persistHuntSession(
    async (args) => {
      calls.push(args);
      return { id: "session-1" };
    },
    "party-1",
    ["Cast Quarentena"],
    {
      huntName: "Test Hunt",
      huntDate: "2026-07-16T12:00:00.000Z",
      rawSessionData: rawSession,
      playerMappings: { boleight: "cast quarentena" },
    },
  );

  assert.deepEqual(result, { id: "session-1" });
  assert.deepEqual(calls, [
    {
      data: {
        partyId: "party-1",
        huntName: "Test Hunt",
        huntDate: new Date("2026-07-16T12:00:00.000Z"),
        duration: 60,
        loot: BigInt(600),
        supplies: BigInt(200),
        balance: BigInt(400),
        rawSessionData: rawSession,
        playerMappings: { Boleight: "Cast Quarentena" },
      },
    },
  ]);
});

test("rejects invalid mapping boundaries before persistence", async () => {
  let createCalls = 0;
  const create = async () => {
    createCalls += 1;
    return {};
  };
  const input = {
    huntName: "Test Hunt",
    rawSessionData: rawSession,
  };

  await assert.rejects(
    persistHuntSession(create, "party-1", ["Teus"], {
      ...input,
      playerMappings: { Teus: "Teus" },
    }),
    /Invalid player mapping source/,
  );
  await assert.rejects(
    persistHuntSession(create, "party-1", ["Teus"], {
      ...input,
      playerMappings: { Boleight: "Outsider" },
    }),
    /Invalid player mapping destination/,
  );
  assert.equal(createCalls, 0);
});

test("derives totals from the log and ignores client totals", async () => {
  const calls: any[] = [];
  await persistHuntSession(
    async (args) => {
      calls.push(args);
      return {};
    },
    "party-1",
    [],
    { huntName: "Test Hunt", rawSessionData: rawSession, loot: 999_999 },
  );
  assert.equal(calls[0].data.loot, BigInt(600));
  assert.equal(calls[0].data.supplies, BigInt(200));
  assert.equal(calls[0].data.balance, BigInt(400));
  assert.equal(calls[0].data.duration, 60);
});

test("computes the balance of a session without a log", async () => {
  const calls: any[] = [];
  await persistHuntSession(
    async (args) => {
      calls.push(args);
      return {};
    },
    "party-1",
    [],
    { huntName: "Manual", loot: 500, supplies: 700 },
  );
  assert.equal(calls[0].data.balance, BigInt(-200));
});

test("rejects NaN, fractions, stray fields and unreadable logs as invalid input", async () => {
  const create = async () => assert.fail("create called");
  for (const input of [
    { huntName: "Hunt", loot: Number.NaN },
    { huntName: "Hunt", loot: 1.5 },
    { huntName: "Hunt", duration: 2.5 },
    { huntName: "Hunt", huntDate: "yesterday" },
    { huntName: "Hunt", balance: 400 },
    { huntName: "Hunt", rawSessionData: "not a log" },
    { huntName: "" },
    null,
  ]) {
    await assert.rejects(
      persistHuntSession(create, "party-1", [], input),
      HuntSessionValidationError,
    );
  }
});

test("stores id-based mappings for members with a character id", async () => {
  const calls: any[] = [];
  await persistHuntSession(
    async (args) => {
      calls.push(args);
      return {};
    },
    "party-1",
    [{ characterId: "char-7", name: "Cast Quarentena", formerNames: [] }],
    {
      huntName: "Test Hunt",
      rawSessionData: rawSession,
      playerMappings: { Boleight: "char-7" },
    },
  );
  assert.deepEqual(calls[0].data.playerMappings, {
    Boleight: { characterId: "char-7", name: "Cast Quarentena" },
  });
});
