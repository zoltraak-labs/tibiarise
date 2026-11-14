import assert from "node:assert/strict";
import test from "node:test";
import {
  isMissingCharacterError,
  settleCharacterWrites,
} from "./character-writes";

const prismaError = (code: string) =>
  Object.assign(new Error(`prisma ${code}`), { code });

test("isMissingCharacterError matches the FK and missing-row codes only", () => {
  assert.equal(isMissingCharacterError(prismaError("P2003")), true);
  assert.equal(isMissingCharacterError(prismaError("P2025")), true);
  assert.equal(isMissingCharacterError(prismaError("P2002")), false);
  assert.equal(isMissingCharacterError(new Error("timeout")), false);
  assert.equal(isMissingCharacterError(null), false);
});

test("settleCharacterWrites is true when every write succeeds", async () => {
  assert.equal(
    await settleCharacterWrites([Promise.resolve(1), Promise.resolve(2)]),
    true,
  );
});

test("settleCharacterWrites is false when the character was deleted", async () => {
  assert.equal(
    await settleCharacterWrites([
      Promise.resolve(1),
      Promise.reject(prismaError("P2003")),
      Promise.reject(prismaError("P2025")),
    ]),
    false,
  );
});

test("settleCharacterWrites rethrows any other error", async () => {
  await assert.rejects(
    settleCharacterWrites([
      Promise.reject(prismaError("P2003")),
      Promise.reject(prismaError("P2002")),
    ]),
    { code: "P2002" },
  );
});
