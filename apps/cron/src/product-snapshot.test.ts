import assert from "node:assert/strict";
import test from "node:test";
import { runProductSnapshot } from "./product-snapshot";

test("the snapshot goes to PostHog as one personless event", async () => {
  const sent: { event: string; properties: Record<string, unknown> }[] = [];
  const result = await runProductSnapshot(
    {
      capture: (event, properties) => sent.push({ event, properties }),
      captureException: () => undefined,
      flush: async () => undefined,
    },
    async () => ({ users_total: 12, companion_users_active_7d: 3 }),
  );
  assert.equal(result.success, true);
  assert.deepEqual(sent, [
    {
      event: "product_daily_snapshot",
      properties: {
        users_total: 12,
        companion_users_active_7d: 3,
        $process_person_profile: false,
      },
    },
  ]);
});

test("without PostHog the totals are still collected and the job succeeds", async () => {
  const result = await runProductSnapshot(undefined, async () => ({
    users_total: 1,
  }));
  assert.equal(result.success, true);
  assert.deepEqual(result.snapshot, { users_total: 1 });
});
