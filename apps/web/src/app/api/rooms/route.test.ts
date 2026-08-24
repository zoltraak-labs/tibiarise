import assert from "node:assert/strict";
import test from "node:test";
import { createRoomsPost } from "./handler";

test("rooms POST rejects an invalid payload without touching the database", async () => {
  let touched = false;
  const post = createRoomsPost({
    db: {
      bossRoom: {
        findUnique: async () => (touched = true),
        create: async () => (touched = true),
      },
    } as never,
    inviteCode: () => "RISE-AAAAAA",
    hostToken: () => "host-token",
  });

  const response = await post(
    new Request("http://test/api/rooms", {
      method: "POST",
      body: JSON.stringify({ bossName: "Ferumbras" }),
    }),
  );

  assert.equal(response.status, 400);
  assert.equal(touched, false);
});

test("rooms POST retries invite collisions and returns the public room projection", async () => {
  const checked: string[] = [];
  const codes = ["RISE-AAAAAA", "RISE-BBBBBB"];
  const post = createRoomsPost({
    db: {
      bossRoom: {
        findUnique: async ({ where }: any) => {
          checked.push(where.inviteCode);
          return checked.length === 1 ? { id: "collision" } : null;
        },
        create: async ({ data }: any) => ({ id: "room-1", ...data }),
      },
    } as never,
    inviteCode: () => codes.shift()!,
    hostToken: () => "host-token",
  });

  const response = await post(
    new Request("http://test/api/rooms", {
      method: "POST",
      body: JSON.stringify({
        bossName: "Ferumbras",
        mechanics: [
          {
            name: "Wave",
            intervalSeconds: 60,
            voiceAlert: "Wave in five seconds",
            preAlertSeconds: 5,
          },
        ],
      }),
    }),
  );
  assert.equal(response.status, 200);
  assert.deepEqual(checked, ["RISE-AAAAAA", "RISE-BBBBBB"]);
  assert.deepEqual(await response.json(), {
    id: "room-1",
    inviteCode: "RISE-BBBBBB",
    bossName: "Ferumbras",
    status: "IDLE",
    hostToken: "host-token",
  });
});
