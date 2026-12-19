import assert from "node:assert/strict";
import test from "node:test";
import { createHuntSessionsGet } from "./handler";

const date = (iso: string) => new Date(iso);

function setup(userId: string | null = "user-1") {
  const wheres: unknown[] = [];
  const get = createHuntSessionsGet({
    db: {
      huntSession: {
        findMany: async (args: unknown) => {
          wheres.push(args);
          return [
            {
              id: "h1",
              partyId: "p1",
              huntName: "Soul War",
              huntDate: date("2026-10-28T20:00:00Z"),
              createdAt: date("2026-10-28T22:00:00Z"),
              duration: 102,
              balance: BigInt(2316190),
              party: { name: "Os Bravos" },
            },
          ];
        },
      },
      profitEntry: {
        findMany: async (args: unknown) => {
          wheres.push(args);
          return [
            {
              id: "e1",
              huntName: "Cobras",
              huntDate: date("2026-10-29T20:00:00Z"),
              createdAt: date("2026-10-29T22:00:00Z"),
              huntDuration: null,
              netProfit: BigInt(-5000),
              character: { name: "Eldra" },
            },
          ];
        },
      },
    } as never,
    authenticate: async () => (userId ? { id: "d1", userId } : null),
  });
  return { get, wheres };
}

const request = new Request("http://test/api/companion/hunt-sessions");

test("an unknown device gets 401", async () => {
  const response = await setup(null).get(request);
  assert.equal(response.status, 401);
});

test("lists party and solo hunts newest first, scoped to the account", async () => {
  const { get, wheres } = setup();
  const body = await (await get(request)).json();
  assert.deepEqual(
    body.hunts.map((hunt: { id: string }) => hunt.id),
    ["e1", "h1"],
  );
  assert.equal(body.hunts[0].balance, -5000);
  assert.equal(body.hunts[1].path, "/dashboard/party/p1");
  assert.match(JSON.stringify(wheres), /user-1/);
});
