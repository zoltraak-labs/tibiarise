import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createAdvisoryJobLock } from "./job-lock";

function fakeClient(locked: boolean) {
  const queries: string[] = [];
  let ended = 0;
  return {
    queries,
    get ended() {
      return ended;
    },
    client: {
      connect: async () => undefined,
      query: async (text: string) => {
        queries.push(text);
        return { rows: [{ locked }] };
      },
      end: async () => {
        ended += 1;
      },
    },
  };
}

describe("advisory job lock", () => {
  it("holds the connection until released", async () => {
    const fake = fakeClient(true);
    const release = await createAdvisoryJobLock("x", () => fake.client)("seed");
    assert.ok(release);
    assert.equal(fake.ended, 0);
    await release();
    assert.equal(fake.ended, 1);
    assert.match(fake.queries[1], /pg_advisory_unlock/);
  });

  it("returns null and closes the connection when already locked", async () => {
    const fake = fakeClient(false);
    const release = await createAdvisoryJobLock("x", () => fake.client)("seed");
    assert.equal(release, null);
    assert.equal(fake.ended, 1);
  });
});
