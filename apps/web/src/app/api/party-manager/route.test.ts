import assert from "node:assert/strict";
import test from "node:test";
import { createPartyManagerGet } from "./handler";

test("party manager propagates unauthenticated access without querying parties", async () => {
  const get = createPartyManagerGet({
    db: {
      party: { findMany: async () => assert.fail("database called") },
    } as never,
    access: async () => ({
      allowed: false,
      status: 401,
      error: "Unauthorized",
    }),
  });
  const response = await get();
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "Unauthorized" });
});

test("party manager scopes active parties to the current member", async () => {
  let query: any;
  const get = createPartyManagerGet({
    db: {
      party: {
        findMany: async (input: any) => {
          query = input;
          return [
            {
              id: "party-1",
              total: BigInt(10),
              members: [
                {
                  isLeader: true,
                  character: {
                    name: "Knight",
                    images: [{ id: "img-1", url: "https://blob.test/a.webp" }],
                  },
                },
              ],
            },
          ];
        },
      },
    } as never,
    access: async () => ({ allowed: true, userId: "user-1" }),
  });
  const response = await get();
  assert.equal(response.status, 200);
  assert.equal(query.where.isActive, true);
  assert.equal(query.where.members.some.userId, "user-1");
  assert.equal(query.include.huntSessions.select.balance, true);
  assert.equal(
    query.include.members.include.character.include.images.where.status,
    "visible",
  );
  assert.deepEqual(await response.json(), [
    {
      id: "party-1",
      total: "10",
      members: [
        {
          isLeader: true,
          character: { name: "Knight", photoUrl: "https://blob.test/a.webp" },
        },
      ],
      sessionCount: 0,
      netBalance: "0",
    },
  ]);
});
