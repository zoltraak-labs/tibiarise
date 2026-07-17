import assert from "node:assert/strict";
import test from "node:test";
import { persistHuntSession } from "./persist-hunt-session";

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
      duration: 60,
      loot: 600,
      supplies: 200,
      balance: 400,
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
    loot: 600,
    supplies: 200,
    balance: 400,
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
