import assert from "node:assert/strict";
import test from "node:test";
import { isPartyOwner } from "./party-ownership";

const party = {
  createdBy: "local-uuid-1",
  creator: { email: "owner@example.com" },
  members: [
    {
      isLeader: true,
      user: { email: "owner@example.com" },
    },
    {
      isLeader: false,
      user: { email: "member@example.com" },
    },
  ],
};

test("recognizes the creator by email even when session id is an OAuth id", () => {
  assert.equal(isPartyOwner(party, "owner@example.com"), true);
});

test("recognizes a leader member by email", () => {
  const delegated = {
    ...party,
    creator: { email: "someone-else@example.com" },
  };
  assert.equal(isPartyOwner(delegated, "owner@example.com"), true);
});

test("rejects non-leader members and strangers", () => {
  assert.equal(isPartyOwner(party, "member@example.com"), false);
  assert.equal(isPartyOwner(party, "stranger@example.com"), false);
});

test("rejects missing session email and partial party payloads", () => {
  assert.equal(isPartyOwner(party, undefined), false);
  assert.equal(isPartyOwner(party, null), false);
  assert.equal(isPartyOwner(party, ""), false);
  assert.equal(
    isPartyOwner(
      { createdBy: "local-uuid-1", creator: null, members: [] },
      "owner@example.com",
    ),
    false,
  );
});

test("matches emails case-insensitively", () => {
  assert.equal(isPartyOwner(party, "OWNER@EXAMPLE.COM"), true);
});
