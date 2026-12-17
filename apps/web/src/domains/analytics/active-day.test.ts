import assert from "node:assert/strict";
import test from "node:test";
import { recordActiveDay, utcDay } from "./active-day";

test("utcDay keeps the UTC calendar day, whatever the hour", () => {
  assert.equal(
    utcDay(new Date("2026-12-17T23:59:59.999Z")).toISOString(),
    "2026-12-17T00:00:00.000Z",
  );
  assert.equal(
    utcDay(new Date("2026-12-18T00:00:00.000Z")).toISOString(),
    "2026-12-18T00:00:00.000Z",
  );
});

test("the first use of the day is reported, repeats are not", async () => {
  const seen = new Set<string>();
  const calls: unknown[] = [];
  const db = {
    productActiveDay: {
      createMany: async ({
        data,
      }: {
        data: { userId: string; surface: string; day: Date }[];
      }) => {
        calls.push(data[0]);
        const key = JSON.stringify(data[0]);
        if (seen.has(key)) return { count: 0 };
        seen.add(key);
        return { count: 1 };
      },
    },
  };
  // biome-ignore lint/suspicious/noExplicitAny: a two-method fake of the Prisma delegate
  const fake = db as any;
  const noon = new Date("2026-12-17T12:00:00Z");
  assert.equal(await recordActiveDay(fake, "u1", "companion", noon), true);
  assert.equal(
    await recordActiveDay(
      fake,
      "u1",
      "companion",
      new Date("2026-12-17T20:00:00Z"),
    ),
    false,
  );
  assert.equal(await recordActiveDay(fake, "u1", "overlay", noon), true);
  assert.equal(
    await recordActiveDay(
      fake,
      "u1",
      "companion",
      new Date("2026-12-18T01:00:00Z"),
    ),
    true,
  );
  assert.equal(calls.length, 4);
});
