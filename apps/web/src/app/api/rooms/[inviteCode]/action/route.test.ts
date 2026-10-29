import assert from "node:assert/strict";
import test from "node:test";
import { createRoomActionPost } from "./handler";

const context = { params: Promise.resolve({ inviteCode: "RISE-AAAAAA" }) };

function baseRoom() {
  return {
    id: "1",
    inviteCode: "RISE-AAAAAA",
    bossName: "Boss",
    bossId: null,
    hostToken: "right",
    status: "IDLE",
    startedAt: null as Date | null,
    pausedAt: null as Date | null,
    elapsedMs: 0,
    version: 0,
    mechanics: [] as unknown[],
  };
}

function request(body: unknown, token = "right") {
  return new Request("http://test", {
    method: "POST",
    headers: { "x-host-token": token },
    body: JSON.stringify(body),
  });
}

test("room actions require a host token before querying the room", async () => {
  const post = createRoomActionPost({
    db: {} as never,
    now: () => new Date(0),
  });
  const response = await post(
    new Request("http://test", { method: "POST", body: "{}" }),
    context,
  );
  assert.equal(response.status, 401);
});

test("room actions reject an invalid host token", async () => {
  const post = createRoomActionPost({
    db: {
      bossRoom: {
        findUnique: async () => ({ id: "1", hostToken: "right" }),
      },
    } as never,
    now: () => new Date(0),
  });
  for (const token of ["wrong", "righ", "right-but-longer"]) {
    const response = await post(request({ action: "START" }, token), context);
    assert.equal(response.status, 403);
  }
});

test("room START writes conditionally on the version and never returns the host token", async () => {
  const room = baseRoom();
  const writes: any[] = [];
  const post = createRoomActionPost({
    db: {
      bossRoom: {
        findUnique: async () => room,
        updateMany: async (args: any) => {
          writes.push(args);
          return { count: 1 };
        },
      },
    } as never,
    now: () => new Date("2026-07-12T10:00:00Z"),
  });
  const response = await post(request({ action: "START" }), context);
  assert.equal(response.status, 200);
  assert.equal(writes.length, 1);
  assert.deepEqual(writes[0].where, { id: "1", version: 0 });
  assert.equal(writes[0].data.version, 1);

  const json = await response.json();
  assert.equal(json.room.version, 1);
  assert.equal(json.room.status, "RUNNING");
  assert.equal(json.room.serverNow, Date.parse("2026-07-12T10:00:00Z"));
  assert.doesNotMatch(JSON.stringify(json), /right/);
});

test("room actions skip the write for no-op transitions", async () => {
  const room = baseRoom();
  let writes = 0;
  const post = createRoomActionPost({
    db: {
      bossRoom: {
        findUnique: async () => room,
        updateMany: async () => {
          writes++;
          return { count: 1 };
        },
      },
    } as never,
    now: () => new Date(0),
  });
  for (const action of ["PAUSE", "RESET"]) {
    const response = await post(request({ action }), context);
    assert.equal(response.status, 200);
  }
  assert.equal(writes, 0);
});

test("room actions re-read and retry when another write won the race", async () => {
  const stale = baseRoom();
  const fresh = {
    ...baseRoom(),
    status: "PAUSED",
    pausedAt: new Date("2026-07-12T10:00:00Z"),
    elapsedMs: 500,
    version: 1,
  };
  const reads = [stale, fresh];
  const writes: any[] = [];
  const post = createRoomActionPost({
    db: {
      bossRoom: {
        findUnique: async ({ select }: any) =>
          select ? { id: "1", hostToken: "right" } : reads.shift(),
        // Only the version currently stored accepts the write.
        updateMany: async (args: any) => {
          writes.push(args);
          return { count: args.where.version === 1 ? 1 : 0 };
        },
      },
    } as never,
    now: () => new Date("2026-07-12T10:00:05Z"),
  });

  const response = await post(request({ action: "START" }), context);
  assert.equal(response.status, 200);
  assert.deepEqual(
    writes.map((w) => w.where.version),
    [0, 1],
  );
  const json = await response.json();
  assert.equal(json.room.version, 2);
  assert.equal(json.room.elapsedMs, 500);
});

test("room UPDATE_MECHANICS rejects invalid timings", async () => {
  const post = createRoomActionPost({
    db: {
      bossRoom: {
        findUnique: async () => ({ id: "1", hostToken: "right" }),
      },
    } as never,
    now: () => new Date(0),
  });
  const bad = [
    { name: "A", intervalSeconds: 0, voiceAlert: "A" },
    { name: "A", intervalSeconds: 10, voiceAlert: "A", preAlertSeconds: 10 },
    { name: "A", intervalSeconds: 10, voiceAlert: "A", preAlertSeconds: 2.5 },
    { name: "", intervalSeconds: 10, voiceAlert: "A" },
  ];
  for (const mechanic of bad) {
    const response = await post(
      request({ action: "UPDATE_MECHANICS", mechanics: [mechanic] }),
      context,
    );
    assert.equal(response.status, 400, JSON.stringify(mechanic));
  }
});

test("room UPDATE_MECHANICS bumps the version in one transaction and skips no-ops", async () => {
  const wave = {
    id: "m1",
    roomId: "1",
    name: "Wave",
    intervalSeconds: 30,
    voiceAlert: "Wave",
    preAlertSeconds: 5,
  };
  const room = { ...baseRoom(), mechanics: [wave] };
  const calls: string[] = [];
  const tx = {
    bossRoom: {
      updateMany: async (args: any) => {
        calls.push(`version:${args.where.version}->${args.data.version}`);
        return { count: 1 };
      },
      findUniqueOrThrow: async () => ({
        ...room,
        version: 1,
        mechanics: [{ ...wave, id: "m2", intervalSeconds: 40 }],
      }),
    },
    bossMechanic: {
      deleteMany: async () => calls.push("delete"),
      createMany: async ({ data }: any) => calls.push(`create:${data.length}`),
    },
  };
  const post = createRoomActionPost({
    db: {
      bossRoom: { findUnique: async () => room },
      $transaction: async (fn: any) => fn(tx),
    } as never,
    now: () => new Date(0),
  });

  const same = await post(
    request({ action: "UPDATE_MECHANICS", mechanics: [wave] }),
    context,
  );
  assert.equal(same.status, 200);
  assert.deepEqual(calls, []);

  const changed = await post(
    request({
      action: "UPDATE_MECHANICS",
      mechanics: [{ ...wave, intervalSeconds: 40 }],
    }),
    context,
  );
  assert.equal(changed.status, 200);
  assert.deepEqual(calls, ["version:0->1", "delete", "create:1"]);
  const json = await changed.json();
  assert.equal(json.room.version, 1);
  assert.equal(json.room.mechanics[0].intervalSeconds, 40);
});
