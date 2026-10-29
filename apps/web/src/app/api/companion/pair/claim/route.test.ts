import assert from "node:assert/strict";
import test from "node:test";
import { hashSecret } from "@/lib/companion-auth";
import { createClaimPairingPost } from "./handler";

const NOW = Date.UTC(2026, 9, 28, 12, 0, 0);
const DEVICE_ID = "8f9c1c2e-6d0e-4f0a-9a3b-2b1c3d4e5f60";

type Device = {
  status: string;
  claimSecretHash: string | null;
  tokenHash: string | null;
  pairingExpires: Date | null;
};

const request = (claimSecret = "claim-secret", deviceId = DEVICE_ID) =>
  new Request("http://test/api/companion/pair/claim", {
    method: "POST",
    body: JSON.stringify({ deviceId, claimSecret }),
  });

function setup(device: Device | null, updated = 1) {
  const updates: { data: Record<string, unknown> }[] = [];
  const post = createClaimPairingPost({
    db: {
      companionDevice: {
        findUnique: async () => device,
        updateMany: async (args: { data: Record<string, unknown> }) => {
          updates.push(args);
          return { count: updated };
        },
      },
    } as never,
    now: () => NOW,
    newToken: () => "device-token",
  });
  return { post, updates };
}

const base: Device = {
  status: "PENDING",
  claimSecretHash: hashSecret("claim-secret"),
  tokenHash: null,
  pairingExpires: new Date(NOW + 60_000),
};

test("claim rejects a malformed body", async () => {
  const { post } = setup(base);
  assert.equal((await post(request("s", "not-a-uuid"))).status, 400);
});

test("a pending device answers 202 until the user confirms", async () => {
  const { post } = setup(base);
  const response = await post(request());
  assert.equal(response.status, 202);
  assert.deepEqual(await response.json(), { status: "pending" });
});

test("a pending device whose code expired answers 410", async () => {
  const { post } = setup({ ...base, pairingExpires: new Date(NOW - 1) });
  assert.equal((await post(request())).status, 410);
});

test("a wrong claim secret or unknown device answers 401", async () => {
  assert.equal((await setup(base).post(request("wrong"))).status, 401);
  assert.equal((await setup(null).post(request())).status, 401);
});

test("the first claim after confirmation returns the token and stores its hash", async () => {
  const { post, updates } = setup({ ...base, status: "PAIRED" });
  const response = await post(request());
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { token: "device-token" });
  assert.equal(updates[0].data.tokenHash, hashSecret("device-token"));
  assert.equal(updates[0].data.claimSecretHash, null);
});

test("a second claim returns 409 and no token", async () => {
  const { post } = setup({
    ...base,
    status: "PAIRED",
    tokenHash: hashSecret("device-token"),
  });
  const response = await post(request());
  assert.equal(response.status, 409);
  assert.equal((await response.json()).token, undefined);
});

test("losing a concurrent claim returns 409", async () => {
  const { post } = setup({ ...base, status: "PAIRED" }, 0);
  assert.equal((await post(request())).status, 409);
});

test("a revoked device cannot claim", async () => {
  const { post } = setup({ ...base, status: "REVOKED" });
  assert.equal((await post(request())).status, 401);
});
