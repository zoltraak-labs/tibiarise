import assert from "node:assert/strict";
import test from "node:test";
import { type FlagClient, isServerFlagOn } from "./server-flags";

const client = (on: boolean, seen: unknown[] = []): FlagClient => ({
  evaluateFlags: async (distinctId, options) => {
    seen.push({ distinctId, ...options });
    return {
      isEnabled: (key, read) => {
        seen.push({ key, ...read });
        return on;
      },
    };
  },
});

test("a flag is on only when PostHog says so", async () => {
  assert.equal(await isServerFlagOn("f", "u", client(true)), true);
  assert.equal(await isServerFlagOn("f", "u", client(false)), false);
});

test("no PostHog key and a failing PostHog both mean off", async () => {
  assert.equal(await isServerFlagOn("f", "u", null), false);
  const failing: FlagClient = {
    evaluateFlags: async () => {
      throw new Error("timeout");
    },
  };
  assert.equal(await isServerFlagOn("f", "u", failing), false);
});

test("it asks for that one flag and sends no event", async () => {
  const seen: unknown[] = [];
  await isServerFlagOn("f", "u", client(true, seen));
  assert.deepEqual(seen, [
    { distinctId: "u", flagKeys: ["f"], disableGeoip: true },
    { key: "f", sendFeatureFlagEvents: false },
  ]);
});

test("person properties reach PostHog, for release conditions", async () => {
  const seen: unknown[] = [];
  await isServerFlagOn("f", "u", client(true, seen), { user_id: "42" });
  assert.deepEqual(seen[0], {
    distinctId: "u",
    flagKeys: ["f"],
    disableGeoip: true,
    personProperties: { user_id: "42" },
  });
});
