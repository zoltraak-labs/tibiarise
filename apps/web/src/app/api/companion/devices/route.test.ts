import assert from "node:assert/strict";
import test from "node:test";
import { createDeviceDelete, createDevicesGet } from "./handler";

const NOW = Date.UTC(2026, 9, 28, 22, 0, 0);
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const del = () =>
  new Request("http://test/api/companion/devices/x", { method: "DELETE" });

test("listing and revoking require a signed-in user", async () => {
  const deps = { db: {} as never, getUserId: async () => null, now: () => NOW };
  assert.equal((await createDevicesGet(deps)()).status, 401);
  assert.equal(
    (await createDeviceDelete(deps)(del(), params("d1"))).status,
    401,
  );
});

test("the list shows only the user's paired devices", async () => {
  let where: unknown;
  const get = createDevicesGet({
    db: {
      companionDevice: {
        findMany: async (args: { where: unknown }) => {
          where = args.where;
          return [
            {
              id: "d1",
              appVersion: "0.1.0",
              lastSeenAt: null,
              createdAt: new Date(NOW),
            },
          ];
        },
      },
    } as never,
    getUserId: async () => "user-1",
    now: () => NOW,
  });
  const response = await get();
  assert.equal(response.status, 200);
  assert.equal((await response.json()).devices[0].id, "d1");
  assert.deepEqual(where, { userId: "user-1", status: "PAIRED" });
});

function revokeSetup(device: { status: string } | null) {
  const updates: unknown[] = [];
  let lookup: unknown;
  const remove = createDeviceDelete({
    db: {
      companionDevice: {
        findFirst: async (args: { where: unknown }) => {
          lookup = args.where;
          return device;
        },
        update: async (args: unknown) => {
          updates.push(args);
          return {};
        },
      },
    } as never,
    getUserId: async () => "user-1",
    now: () => NOW,
  });
  return { remove, updates, lookup: () => lookup };
}

test("revoking marks the device revoked and drops its token", async () => {
  const { remove, updates, lookup } = revokeSetup({ status: "PAIRED" });
  const response = await remove(del(), params("d1"));
  assert.equal(response.status, 204);
  assert.deepEqual(lookup(), { id: "d1", userId: "user-1" });
  assert.deepEqual(updates, [
    {
      where: { id: "d1" },
      data: { status: "REVOKED", revokedAt: new Date(NOW), tokenHash: null },
    },
  ]);
});

test("another user's device is not found", async () => {
  const { remove, updates } = revokeSetup(null);
  assert.equal((await remove(del(), params("d1"))).status, 404);
  assert.equal(updates.length, 0);
});

test("revoking twice is harmless", async () => {
  const { remove, updates } = revokeSetup({ status: "REVOKED" });
  assert.equal((await remove(del(), params("d1"))).status, 204);
  assert.equal(updates.length, 0);
});
