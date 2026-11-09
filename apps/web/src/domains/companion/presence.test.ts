import assert from "node:assert/strict";
import test from "node:test";
import {
  type DevicePresence,
  memberStatus,
  PRESENCE_GRACE_MS,
  partyPresence,
} from "./presence";

const NOW = Date.parse("2026-11-09T12:00:00Z");
const ago = (ms: number) => new Date(NOW - ms);
const eldra = { userId: "u1", character: { name: "Eldra" } };

const device = (over: Partial<DevicePresence> = {}): DevicePresence => ({
  userId: "u1",
  presenceAt: ago(5_000),
  presenceCharacter: "Eldra",
  ...over,
});

test("a recent heartbeat as the member's character is online", () => {
  assert.equal(memberStatus(eldra, [device()], NOW), "online");
});

test("the character name is compared ignoring case", () => {
  assert.equal(
    memberStatus(eldra, [device({ presenceCharacter: "eldra" })], NOW),
    "online",
  );
});

test("a heartbeat past the grace is offline, at the limit it is still online", () => {
  const at = (ms: number) => [device({ presenceAt: ago(ms) })];
  assert.equal(memberStatus(eldra, at(PRESENCE_GRACE_MS), NOW), "online");
  assert.equal(memberStatus(eldra, at(PRESENCE_GRACE_MS + 1), NOW), "offline");
});

test("Tibia closed or on the login screen (no character) is offline", () => {
  assert.equal(
    memberStatus(eldra, [device({ presenceCharacter: null })], NOW),
    "offline",
  );
});

test("playing another character does not make this member online", () => {
  assert.equal(
    memberStatus(eldra, [device({ presenceCharacter: "Olifans" })], NOW),
    "offline",
  );
});

test("a user without any heartbeat has no companion", () => {
  assert.equal(memberStatus(eldra, [], NOW), "noCompanion");
  assert.equal(
    memberStatus(eldra, [device({ presenceAt: null })], NOW),
    "noCompanion",
  );
});

test("another user's device never counts for this member", () => {
  assert.equal(
    memberStatus(eldra, [device({ userId: "u2" })], NOW),
    "noCompanion",
  );
});

test("any of the member's devices can make them online", () => {
  const devices = [
    device({ presenceAt: ago(120_000) }),
    device({ presenceAt: ago(3_000) }),
  ];
  assert.equal(memberStatus(eldra, devices, NOW), "online");
});

test("the party list marks the reader's own character", () => {
  const rows = [eldra, { userId: "u2", character: { name: "Olifans" } }];
  assert.deepEqual(partyPresence(rows, [device()], "u1", NOW), [
    { name: "Eldra", status: "online", self: true },
    { name: "Olifans", status: "noCompanion", self: false },
  ]);
});
