import assert from "node:assert/strict";
import test from "node:test";
import { logVerificationMismatch } from "./verification-logging";

test("verification mismatch logs no comment or verification code", () => {
  const captured: unknown[][] = [];

  logVerificationMismatch("Safe Knight", (...args) => captured.push(args));

  assert.deepEqual(captured, [
    [
      "Character comment does not contain the verification code",
      { characterName: "Safe Knight" },
    ],
  ]);
});
