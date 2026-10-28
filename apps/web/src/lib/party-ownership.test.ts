import assert from "node:assert/strict";
import test from "node:test";
import { isPartyOwner } from "./party-ownership";

test("trusts the ownership flag resolved by the API", () => {
  assert.equal(isPartyOwner({ viewerIsOwner: true }), true);
  assert.equal(isPartyOwner({ viewerIsOwner: false }), false);
});

test("treats a missing flag as not the owner", () => {
  assert.equal(isPartyOwner({}), false);
  assert.equal(isPartyOwner({ viewerIsOwner: null }), false);
});
