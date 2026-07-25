import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, test } from "node:test";
import { formatHuntTime } from "./hunt-time";

const originalTimezone = process.env.TZ;

afterEach(() => {
  process.env.TZ = originalTimezone;
});

test("hunt time markup is stable across server and browser timezones", () => {
  const occurredAt = new Date("2026-07-21T22:27:33.000Z");

  process.env.TZ = "UTC";
  const serverMarkup = formatHuntTime(occurredAt, "pt");

  process.env.TZ = "America/Sao_Paulo";
  const browserMarkup = formatHuntTime(occurredAt, "pt");

  assert.equal(browserMarkup, serverMarkup);
  assert.equal(browserMarkup, "19:27");
});

test("home tickers use the shared hydration-safe formatter", () => {
  const sources = ["./home-dashboard.tsx", "./profit-ticker.tsx"].map((path) =>
    readFileSync(new URL(path, import.meta.url), "utf8"),
  );

  for (const source of sources) {
    assert.match(source, /formatHuntTime\(hunt\.timeAgo, locale\)/);
    assert.doesNotMatch(source, /\.toLocaleTimeString\(/);
  }
});
