import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canonicalCharacterUrls,
  characterLifecycleUrls,
  getIndexNowConfig,
  submitIndexNowUrls,
} from ".";

describe("IndexNow notification policy", () => {
  it("stays disabled for missing or unsafe configuration", () => {
    assert.equal(getIndexNowConfig({}), null);
    assert.equal(getIndexNowConfig({ INDEXNOW_KEY: "short" }), null);
    assert.equal(
      getIndexNowConfig({
        INDEXNOW_ENDPOINT: "http://localhost/indexnow",
        INDEXNOW_KEY: "valid-key-123",
      }),
      null,
    );
  });

  it("does not call HTTP when credentials are absent", async () => {
    let called = false;
    const result = await submitIndexNowUrls({
      config: null,
      fetcher: async () => {
        called = true;
        return { ok: true, status: 200 };
      },
      urls: canonicalCharacterUrls("Sir Test"),
    });
    assert.equal(result, "skipped");
    assert.equal(called, false);
  });

  it("emits canonical localized URLs for eligible lifecycle changes", () => {
    const created = characterLifecycleUrls({
      current: { eligible: true, name: "Sir Test" },
    });
    assert.deepEqual(created, canonicalCharacterUrls("Sir Test"));

    const updated = characterLifecycleUrls({
      current: { eligible: true, name: "Sir Test" },
      previous: { eligible: true, name: "Sir Test" },
      relevantContentChanged: true,
    });
    assert.deepEqual(updated, created);

    const removed = characterLifecycleUrls({
      previous: { eligible: true, name: "Sir Test" },
    });
    assert.deepEqual(removed, created);

    assert.deepEqual(
      characterLifecycleUrls({
        current: { eligible: false, name: "Thin" },
        previous: { eligible: false, name: "Thin" },
        relevantContentChanged: true,
      }),
      [],
    );
  });

  it("injects HTTP, retries transient failures and never logs secrets", async () => {
    const config = getIndexNowConfig({ INDEXNOW_KEY: "valid-key-123" });
    assert.ok(config);
    const requests: Array<{ input: string; init?: RequestInit }> = [];
    const logs: unknown[] = [];
    const sleeps: number[] = [];

    const result = await submitIndexNowUrls({
      config,
      fetcher: async (input, init) => {
        requests.push({ input: String(input), init });
        return {
          ok: requests.length === 3,
          status: requests.length === 3 ? 200 : 503,
        };
      },
      logger: (event) => logs.push(event),
      sleep: async (milliseconds) => {
        sleeps.push(milliseconds);
      },
      urls: canonicalCharacterUrls("Sir Test"),
    });

    assert.equal(result, "submitted");
    assert.equal(requests.length, 3);
    assert.deepEqual(sleeps, [250, 500]);
    const payload = JSON.parse(String(requests[0].init?.body));
    assert.equal(payload.key, "valid-key-123");
    assert.deepEqual(payload.urlList, canonicalCharacterUrls("Sir Test"));
    assert.doesNotMatch(JSON.stringify(logs), /valid-key-123|Sir Test/);
  });

  it("filters external, private and non-canonical URLs without a request", async () => {
    const config = getIndexNowConfig({ INDEXNOW_KEY: "valid-key-123" });
    let called = false;
    const result = await submitIndexNowUrls({
      config,
      fetcher: async () => {
        called = true;
        return { ok: true, status: 200 };
      },
      urls: [
        "https://evil.example/en/character/Test",
        "https://tibiarise.app/en/dashboard",
        "https://tibiarise.app/en/character/Test?preview=1",
      ],
    });
    assert.equal(result, "skipped");
    assert.equal(called, false);
  });
});
