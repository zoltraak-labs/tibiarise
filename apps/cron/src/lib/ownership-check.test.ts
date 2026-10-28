import assert from "node:assert/strict";
import test from "node:test";
import { decideOwnership, normalizeAccountCreated } from "./ownership-check";

test("a traded flag turning on while owned is a sale", () => {
  assert.deepEqual(
    decideOwnership(
      { lastTradedFlag: false, accountCreated: null },
      { traded: true, accountCreated: null },
    ),
    { kind: "sold", reason: "tradedFlag" },
  );
});

test("a character already traded at verification is not a sale by the flag alone", () => {
  assert.deepEqual(
    decideOwnership(
      { lastTradedFlag: true, accountCreated: null },
      { traded: true, accountCreated: null },
    ),
    {
      kind: "unchanged",
      baseline: { lastTradedFlag: true, accountCreated: null },
    },
  );
});

test("an account change is a sale even when the flag was already on", () => {
  assert.deepEqual(
    decideOwnership(
      { lastTradedFlag: true, accountCreated: "2010-01-01T00:00:00Z" },
      { traded: true, accountCreated: "2019-05-05T00:00:00Z" },
    ),
    { kind: "sold", reason: "accountChanged" },
  );
});

test("characters verified before tracking only record a baseline", () => {
  assert.deepEqual(
    decideOwnership(
      { lastTradedFlag: null, accountCreated: null },
      { traded: true, accountCreated: "2010-01-01T00:00:00Z" },
    ),
    {
      kind: "unchanged",
      baseline: {
        lastTradedFlag: true,
        accountCreated: "2010-01-01T00:00:00Z",
      },
    },
  );
});

test("a hidden account keeps the last known creation date", () => {
  assert.deepEqual(
    decideOwnership(
      { lastTradedFlag: false, accountCreated: "2010-01-01T00:00:00Z" },
      { traded: false, accountCreated: null },
    ),
    {
      kind: "unchanged",
      baseline: {
        lastTradedFlag: false,
        accountCreated: "2010-01-01T00:00:00Z",
      },
    },
  );
});

test("a cleared flag becomes the new baseline so a later sale is caught", () => {
  const first = decideOwnership(
    { lastTradedFlag: true, accountCreated: null },
    { traded: false, accountCreated: null },
  );
  assert.equal(first.kind, "unchanged");
  if (first.kind !== "unchanged") return;
  assert.deepEqual(
    decideOwnership(first.baseline, { traded: true, accountCreated: null }),
    { kind: "sold", reason: "tradedFlag" },
  );
});

test("blank account dates normalize to null", () => {
  assert.equal(normalizeAccountCreated(""), null);
  assert.equal(normalizeAccountCreated(undefined), null);
  assert.equal(normalizeAccountCreated(" 2010 "), "2010");
});
