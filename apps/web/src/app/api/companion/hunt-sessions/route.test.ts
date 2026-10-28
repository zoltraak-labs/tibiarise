import assert from "node:assert/strict";
import test from "node:test";
import { huntSessionKey } from "@/domains/party-tracking/session-key";
import { createHuntSessionsPost } from "./handler";

const session = `Session data: From 2026-10-28, 19:58:02 to 2026-10-28, 21:40:11
Session: 01:42h
Loot Type: Market
Loot: 4,218,300
Supplies: 1,902,110
Balance: 2,316,190
Gui (Leader)
	Loot: 4,218,300
	Supplies: 1,902,110
	Balance: 2,316,190
	Damage: 1
	Healing: 1`;

const request = (body: unknown) =>
  new Request("http://test/api/companion/hunt-sessions", {
    method: "POST",
    body: JSON.stringify(body),
  });

// user-1 is a member of the active party p1. The fake answers like the
// database would for that query, so a membership check that forgets the
// user or the party lets the wrong device through and the tests catch it.
function setup({ member = true, existing = false, userId = "user-1" } = {}) {
  const created: { data: Record<string, unknown> }[] = [];
  const post = createHuntSessionsPost({
    db: {
      partyMember: {
        findFirst: async (args: {
          where: {
            partyId?: string;
            userId?: string;
            party?: { isActive?: boolean };
          };
        }) =>
          member &&
          args.where.partyId === "p1" &&
          args.where.userId === "user-1" &&
          args.where.party?.isActive === true
            ? { id: "m1" }
            : null,
        findMany: async () => [
          { character: { id: "c1", name: "Gui", formerNames: [] } },
        ],
      },
      huntSession: {
        create: async (args: { data: Record<string, unknown> }) => {
          if (existing) {
            throw Object.assign(new Error("dup"), { code: "P2002" });
          }
          created.push(args);
          return { id: "hs1" };
        },
      },
    } as never,
    authenticate: async () => ({ id: "device-1", userId }),
  });
  return { post, created };
}

test("saving a hunt requires a paired device", async () => {
  const post = createHuntSessionsPost({
    db: {} as never,
    authenticate: async () => null,
  });
  const response = await post(
    request({ partyId: "p1", rawSessionData: session }),
  );
  assert.equal(response.status, 401);
});

test("text that is not a session is rejected", async () => {
  const { post } = setup();
  const response = await post(request({ partyId: "p1", rawSessionData: "hi" }));
  assert.equal(response.status, 400);
});

test("only members of an active party can save to it", async () => {
  const { post, created } = setup({ member: false });
  const response = await post(
    request({ partyId: "p1", rawSessionData: session }),
  );
  assert.equal(response.status, 403);
  assert.equal(created.length, 0);
});

test("a device of another account cannot save to someone else's party", async () => {
  const { post, created } = setup({ userId: "user-2" });
  const response = await post(
    request({ partyId: "p1", rawSessionData: session }),
  );
  assert.equal(response.status, 403);
  assert.equal(created.length, 0);
});

test("a copied session is saved with its key and the totals from the log", async () => {
  const { post, created } = setup();
  const response = await post(
    request({ partyId: "p1", rawSessionData: session }),
  );
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { status: "accepted", id: "hs1" });
  assert.equal(created[0].data.sessionKey, huntSessionKey(session));
  assert.equal(created[0].data.huntName, "Hunt 2026-10-28");
  assert.equal(created[0].data.loot, BigInt(4218300));
  assert.equal(created[0].data.partyId, "p1");
});

test("the same session saved twice answers duplicate", async () => {
  const { post } = setup({ existing: true });
  const response = await post(
    request({ partyId: "p1", rawSessionData: session }),
  );
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "duplicate" });
});
