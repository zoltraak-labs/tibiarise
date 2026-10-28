import assert from "node:assert/strict";
import test from "node:test";
import { hashSecret } from "@/lib/companion-auth";
import { createConfirmPairingPost } from "./handler";

const NOW = Date.UTC(2026, 9, 28, 12, 0, 0);
const allow = async () => ({ allowed: true, remaining: 9 });
const request = (body: unknown) =>
  new Request("http://test/api/companion/pair/confirm", {
    method: "POST",
    body: JSON.stringify(body),
  });

type Device = { id: string; status: string; pairingExpires: Date | null };

function setup(device: Device | null, updated = 1) {
  const updates: unknown[] = [];
  const post = createConfirmPairingPost({
    db: {
      companionDevice: {
        findUnique: async (args: { where: { pairingCodeHash: string } }) =>
          args.where.pairingCodeHash === hashSecret("K7QM-4XPA")
            ? device
            : null,
        updateMany: async (args: unknown) => {
          updates.push(args);
          return { count: updated };
        },
      },
    } as never,
    now: () => NOW,
    getUserId: async () => "user-1",
    limit: allow,
  });
  return { post, updates };
}

const pending: Device = {
  id: "device-1",
  status: "PENDING",
  pairingExpires: new Date(NOW + 60_000),
};

test("confirm requires a signed-in user", async () => {
  const post = createConfirmPairingPost({
    db: {} as never,
    now: () => NOW,
    getUserId: async () => null,
    limit: allow,
  });
  const response = await post(request({ code: "K7QM-4XPA" }));
  assert.equal(response.status, 401);
});

test("confirm rejects malformed codes", async () => {
  const { post } = setup(pending);
  assert.equal((await post(request({ code: "12" }))).status, 400);
  assert.equal((await post(request({}))).status, 400);
});

test("confirm accepts the code typed in lower case without the dash", async () => {
  const { post, updates } = setup(pending);
  const response = await post(request({ code: "k7qm4xpa" }));
  assert.equal(response.status, 200);
  assert.deepEqual(updates, [
    {
      where: { id: "device-1", status: "PENDING" },
      data: { userId: "user-1", status: "PAIRED", pairingCodeHash: null },
    },
  ]);
});

test("an unknown code returns 404", async () => {
  const { post } = setup(pending);
  assert.equal((await post(request({ code: "AAAA-BBBB" }))).status, 404);
});

test("an expired code returns 410", async () => {
  const { post, updates } = setup({
    ...pending,
    pairingExpires: new Date(NOW),
  });
  assert.equal((await post(request({ code: "K7QM-4XPA" }))).status, 410);
  assert.equal(updates.length, 0);
});

test("a device that is not pending cannot be confirmed again", async () => {
  const paired = setup({ ...pending, status: "PAIRED" });
  assert.equal((await paired.post(request({ code: "K7QM-4XPA" }))).status, 409);
  const revoked = setup({ ...pending, status: "REVOKED" });
  assert.equal(
    (await revoked.post(request({ code: "K7QM-4XPA" }))).status,
    409,
  );
});

test("losing the race to another confirmation returns 409", async () => {
  const { post } = setup(pending, 0);
  assert.equal((await post(request({ code: "K7QM-4XPA" }))).status, 409);
});

test("confirm is rate limited per user", async () => {
  const post = createConfirmPairingPost({
    db: {} as never,
    now: () => NOW,
    getUserId: async () => "user-1",
    limit: async () => ({ allowed: false, remaining: 0 }),
  });
  assert.equal((await post(request({ code: "K7QM-4XPA" }))).status, 429);
});
