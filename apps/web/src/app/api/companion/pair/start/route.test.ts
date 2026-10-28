import assert from "node:assert/strict";
import test from "node:test";
import { hashSecret } from "@/lib/companion-auth";
import { createStartPairingPost } from "./handler";

const allow = async () => ({ allowed: true, remaining: 9 });
const request = () =>
  new Request("http://test/api/companion/pair/start", {
    method: "POST",
    headers: { "x-forwarded-for": "1.2.3.4", "x-companion-version": "0.1.0" },
  });

test("start creates a pending device and returns the code and claim secret", async () => {
  const created: unknown[] = [];
  const post = createStartPairingPost({
    db: {
      companionDevice: {
        create: async (args: { data: unknown }) => {
          created.push(args.data);
          return { id: "device-1" };
        },
      },
    } as never,
    now: () => Date.UTC(2026, 9, 28, 12, 0, 0),
    limit: allow,
    newCode: () => "K7QM-4XPA",
    newSecret: () => "claim-secret",
  });

  const response = await post(request());
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), {
    deviceId: "device-1",
    code: "K7QM-4XPA",
    claimSecret: "claim-secret",
    expiresAt: "2026-10-28T12:10:00.000Z",
  });
  assert.deepEqual(created, [
    {
      pairingCodeHash: hashSecret("K7QM-4XPA"),
      pairingExpires: new Date("2026-10-28T12:10:00.000Z"),
      claimSecretHash: hashSecret("claim-secret"),
      appVersion: "0.1.0",
    },
  ]);
});

test("start never stores the raw code or secret", async () => {
  let stored = "";
  const post = createStartPairingPost({
    db: {
      companionDevice: {
        create: async (args: { data: unknown }) => {
          stored = JSON.stringify(args.data);
          return { id: "d" };
        },
      },
    } as never,
    now: () => 0,
    limit: allow,
    newCode: () => "K7QM-4XPA",
    newSecret: () => "claim-secret",
  });
  await post(request());
  assert.ok(!stored.includes("K7QM-4XPA"));
  assert.ok(!stored.includes("claim-secret"));
});

test("start retries with a new code when the code hash collides", async () => {
  const codes = ["AAAA-AAAA", "BBBB-BBBB"];
  let calls = 0;
  const post = createStartPairingPost({
    db: {
      companionDevice: {
        create: async () => {
          calls++;
          if (calls === 1)
            throw Object.assign(new Error("dup"), { code: "P2002" });
          return { id: "d" };
        },
      },
    } as never,
    now: () => 0,
    limit: allow,
    newCode: () => codes.shift() ?? "CCCC-CCCC",
    newSecret: () => "s",
  });
  const response = await post(request());
  assert.equal(response.status, 201);
  assert.equal((await response.json()).code, "BBBB-BBBB");
});

test("start is rate limited per IP", async () => {
  let key = "";
  const post = createStartPairingPost({
    db: {
      companionDevice: { create: async () => assert.fail("database called") },
    } as never,
    now: () => 0,
    limit: async (k) => {
      key = k;
      return { allowed: false, remaining: 0 };
    },
    newCode: () => "K7QM-4XPA",
    newSecret: () => "s",
  });
  const response = await post(request());
  assert.equal(response.status, 429);
  assert.equal(key, "companion-pair:1.2.3.4");
});
