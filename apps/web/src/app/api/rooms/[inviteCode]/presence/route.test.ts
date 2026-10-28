import assert from "node:assert/strict";
import test from "node:test";
import { hashSecretToken } from "@/domains/boss-room/secrets";
import { createPresenceHandlers } from "./handler";

const context = { params: Promise.resolve({ inviteCode: "RISE-AAAAAA" }) };
const allow = async () => ({ allowed: true, remaining: 1 });
const allowLocal = () => ({ allowed: true, remaining: 1 });

function fakeDb(activeCount = 0) {
  const rows: any[] = [];
  return {
    rows,
    db: {
      bossRoom: {
        findUnique: async () => ({ id: "room-1" }),
      },
      bossRoomParticipant: {
        count: async () => activeCount,
        create: async ({ data }: any) => {
          const row = { id: `p${rows.length + 1}`, ...data };
          rows.push(row);
          return { id: row.id };
        },
        updateMany: async ({ where, data }: any) => {
          const matches = rows.filter((r) => r.tokenHash === where.tokenHash);
          for (const row of matches) Object.assign(row, data);
          return { count: matches.length };
        },
        deleteMany: async ({ where }: any) => {
          const index = rows.findIndex((r) => r.tokenHash === where.tokenHash);
          if (index >= 0) rows.splice(index, 1);
          return { count: index >= 0 ? 1 : 0 };
        },
      },
    } as never,
  };
}

function handlers(db: never, limit = allow) {
  let n = 0;
  return createPresenceHandlers({
    db,
    now: () => new Date(0),
    newToken: () => `token-${++n}`,
    limit,
    limitLocal: allowLocal,
  });
}

function call(body: unknown, token?: string) {
  return new Request("http://test", {
    method: "POST",
    headers: token ? { "x-participant-token": token } : {},
    body: JSON.stringify(body),
  });
}

test("joining issues a secret token and stores only its hash", async () => {
  const { db, rows } = fakeDb();
  const { POST } = handlers(db);
  const response = await POST(call({ name: "Knight" }), context);
  assert.equal(response.status, 200);
  const json = await response.json();
  assert.deepEqual(json, { participantId: "p1", participantToken: "token-1" });
  assert.equal(rows[0].tokenHash, hashSecretToken("token-1"));
  assert.doesNotMatch(JSON.stringify(rows), /"token-1"/);
});

test("only the token holder can update or remove a participant", async () => {
  const { db, rows } = fakeDb();
  const { POST, PATCH, DELETE } = handlers(db);
  await POST(call({ name: "Knight" }), context);
  await POST(call({ name: "Druid" }), context);

  // Knowing the public id is not enough.
  const forged = await PATCH(call({ pid: "p1", name: "Hacked" }), context);
  assert.equal(forged.status, 404);
  const wrong = await PATCH(call({ name: "Hacked" }, "token-9"), context);
  assert.equal(wrong.status, 404);
  assert.equal(rows[0].name, "Knight");

  const own = await PATCH(
    call({ name: "  Paladin  ", audio: true }, "token-2"),
    context,
  );
  assert.equal(own.status, 200);
  assert.equal(rows[1].name, "Paladin");
  assert.equal(rows[1].audio, true);
  assert.equal(rows[0].name, "Knight");

  await DELETE(call({}, "token-1"), context);
  assert.deepEqual(
    rows.map((r) => r.id),
    ["p2"],
  );
});

test("joins are rate limited and capped per room", async () => {
  const limited = handlers(fakeDb().db, async () => ({
    allowed: false,
    remaining: 0,
  }));
  assert.equal((await limited.POST(call({}), context)).status, 429);

  const full = handlers(fakeDb(50).db);
  assert.equal((await full.POST(call({}), context)).status, 409);
});
