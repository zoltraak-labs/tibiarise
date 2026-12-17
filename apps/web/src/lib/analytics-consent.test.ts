import assert from "node:assert/strict";
import test from "node:test";
import { readConsentDecision } from "./analytics-consent";

const cookie = (value: object) => encodeURIComponent(JSON.stringify(value));

test("a saved choice reads as true or false", () => {
  assert.equal(
    readConsentDecision(cookie({ analytics: true, version: 1 })),
    true,
  );
  assert.equal(
    readConsentDecision(cookie({ analytics: false, version: 1 })),
    false,
  );
});

test("no cookie, or one that cannot be read, is still undecided", () => {
  assert.equal(readConsentDecision(undefined), null);
  assert.equal(readConsentDecision(""), null);
  assert.equal(readConsentDecision("not-json"), null);
  assert.equal(readConsentDecision(cookie({ version: 1 })), null);
});
