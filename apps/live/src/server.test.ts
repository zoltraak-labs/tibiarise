import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { createLiveServer, type LiveRoutes, MAX_BODY_BYTES } from "./server";

async function withServer(
  run: (base: string, seen: string[]) => Promise<void>,
) {
  const seen: string[] = [];
  const routes: LiveRoutes = {
    presence: async (call) => {
      seen.push(`presence ${call.token} ${JSON.stringify(call.body)}`);
      return { status: 200, body: { ok: true, nextMs: 30_000 }, headers: {} };
    },
    party: async (call, partyId) => {
      seen.push(`party ${call.token} ${partyId}`);
      return { status: 200, body: { members: [] }, headers: { "X-Test": "1" } };
    },
  };
  const server = createLiveServer(routes, () => {});
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${port}`, seen);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test("the heartbeat reaches the handler with its headers and body", async () => {
  await withServer(async (base, seen) => {
    const response = await fetch(`${base}/api/companion/presence`, {
      method: "POST",
      headers: { Authorization: "Bearer t1" },
      body: JSON.stringify({ character: "Eldra" }),
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true, nextMs: 30_000 });
    assert.deepEqual(seen, ['presence t1 {"character":"Eldra"}']);
  });
});

test("the party read gets the party id and the handler's headers go back", async () => {
  await withServer(async (base, seen) => {
    const response = await fetch(
      `${base}/api/companion/parties/p%201/presence`,
    );
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("x-test"), "1");
    assert.deepEqual(seen, ["party null p 1"]);
  });
});

test("unknown paths are not the party's notFound, wrong methods are 405", async () => {
  await withServer(async (base, seen) => {
    const missing = await fetch(`${base}/api/companion/me`);
    assert.equal(missing.status, 404);
    assert.deepEqual(await missing.json(), { error: "noRoute" });
    assert.equal((await fetch(`${base}/api/companion/presence`)).status, 405);
    assert.equal((await fetch(`${base}/health`)).status, 200);
    assert.deepEqual(seen, []);
  });
});

test("an oversized body is refused before any handler runs", async () => {
  await withServer(async (base, seen) => {
    const response = await fetch(`${base}/api/companion/presence`, {
      method: "POST",
      body: "x".repeat(MAX_BODY_BYTES + 1),
    });
    assert.equal(response.status, 413);
    assert.deepEqual(seen, []);
  });
});

test("a body that is not JSON reaches the heartbeat as null", async () => {
  await withServer(async (base, seen) => {
    await fetch(`${base}/api/companion/presence`, {
      method: "POST",
      headers: { Authorization: "Bearer t1" },
      body: "not json",
    });
    assert.deepEqual(seen, ["presence t1 null"]);
  });
});
