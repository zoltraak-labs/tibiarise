import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_KEEPALIVE_MS,
  DEFAULT_PARTY_POLL_MS,
  presenceGraceMs,
  readLivePace,
} from "./pace";

test("with nothing set the defaults apply and Party Live stays on this site", () => {
  assert.deepEqual(readLivePace({}), {
    keepaliveMs: DEFAULT_KEEPALIVE_MS,
    pollMs: DEFAULT_PARTY_POLL_MS,
    paused: false,
    liveUrl: null,
  });
});

test("the environment changes the pace, within bounds", () => {
  const pace = readLivePace({
    COMPANION_KEEPALIVE_MS: "60000",
    COMPANION_PARTY_POLL_MS: "1",
  });
  assert.equal(pace.keepaliveMs, 60_000);
  assert.equal(pace.pollMs, 5_000);
  assert.equal(
    readLivePace({ COMPANION_KEEPALIVE_MS: "99999999" }).keepaliveMs,
    900_000,
  );
  assert.equal(
    readLivePace({ COMPANION_KEEPALIVE_MS: "soon" }).keepaliveMs,
    DEFAULT_KEEPALIVE_MS,
  );
});

test("the kill switch reads common spellings of yes", () => {
  for (const value of ["1", "true", " YES "]) {
    assert.equal(readLivePace({ COMPANION_LIVE_PAUSED: value }).paused, true);
  }
  assert.equal(readLivePace({ COMPANION_LIVE_PAUSED: "0" }).paused, false);
});

test("the live URL is kept as an http(s) origin only", () => {
  assert.equal(
    readLivePace({ COMPANION_LIVE_URL: "https://live.tibiarise.com/x" })
      .liveUrl,
    "https://live.tibiarise.com",
  );
  assert.equal(
    readLivePace({ COMPANION_LIVE_URL: "ftp://live.tibiarise.com" }).liveUrl,
    null,
  );
  assert.equal(readLivePace({ COMPANION_LIVE_URL: "nope" }).liveUrl, null);
});

test("a member counts as gone after two missed keepalives plus slack", () => {
  assert.equal(presenceGraceMs(30_000), 75_000);
});
