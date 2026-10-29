import assert from "node:assert/strict";
import test from "node:test";
import { createRoomsPost } from "./handler";

const allow = async () => ({ allowed: true, remaining: 1 });
const mechanic = { name: "Wave", intervalSeconds: 30, voiceAlert: "Wave" };

function post(body: unknown, db: unknown, limit = allow) {
  return createRoomsPost({
    db: db as never,
    inviteCode: () => "RISE-AAAAAA",
    hostToken: () => "host-token",
    limit,
  })(
    new Request("http://test/api/rooms", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  );
}

test("rooms POST rejects an invalid payload without touching the database", async () => {
  let touched = false;
  const db = { bossRoom: { create: async () => (touched = true) } };

  const invalid = [
    { bossName: "Ferumbras" },
    { bossName: "Ferumbras", mechanics: [] },
    { bossName: "Ferumbras", mechanics: [{ ...mechanic, intervalSeconds: 0 }] },
    {
      bossName: "Ferumbras",
      mechanics: [{ ...mechanic, intervalSeconds: 1.5 }],
    },
    {
      bossName: "Ferumbras",
      mechanics: [{ ...mechanic, intervalSeconds: "30" }],
    },
    {
      bossName: "Ferumbras",
      mechanics: [{ ...mechanic, intervalSeconds: 3601 }],
    },
    {
      bossName: "Ferumbras",
      mechanics: [{ ...mechanic, preAlertSeconds: 30 }],
    },
    { bossName: "Ferumbras", mechanics: Array(21).fill(mechanic) },
    { bossName: "x".repeat(101), mechanics: [mechanic] },
  ];
  for (const body of invalid) {
    const response = await post(body, db);
    assert.equal(response.status, 400, JSON.stringify(body));
  }
  assert.equal(touched, false);
});

test("rooms POST is rate limited before reading the body", async () => {
  const response = await post({}, {}, async () => ({
    allowed: false,
    remaining: 0,
  }));
  assert.equal(response.status, 429);
});

test("rooms POST retries invite collisions on the unique index", async () => {
  const codes = ["RISE-AAAAAA", "RISE-BBBBBB"];
  const attempted: string[] = [];
  const created: any[] = [];
  const response = await createRoomsPost({
    db: {
      bossRoom: {
        create: async ({ data }: any) => {
          attempted.push(data.inviteCode);
          if (attempted.length === 1) {
            throw Object.assign(new Error("Unique constraint"), {
              code: "P2002",
            });
          }
          created.push(data);
          return { id: "room-1", status: "IDLE", ...data };
        },
      },
    } as never,
    inviteCode: () => codes.shift()!,
    hostToken: () => "host-token",
    limit: allow,
  })(
    new Request("http://test/api/rooms", {
      method: "POST",
      body: JSON.stringify({ bossName: "Ferumbras", mechanics: [mechanic] }),
    }),
  );

  assert.equal(response.status, 200);
  assert.deepEqual(attempted, ["RISE-AAAAAA", "RISE-BBBBBB"]);
  assert.deepEqual(await response.json(), {
    id: "room-1",
    inviteCode: "RISE-BBBBBB",
    bossName: "Ferumbras",
    status: "IDLE",
    hostToken: "host-token",
  });
  // preAlertSeconds defaults to 5 and stays below the interval.
  assert.deepEqual(created[0].mechanics.create, [
    { ...mechanic, preAlertSeconds: 5 },
  ]);
});
