import assert from "node:assert/strict";
import test from "node:test";
import {
  logVerificationMismatch,
  verificationMismatchResponse,
} from "./verification-logging";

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

test("verification mismatch preserves the public 401 response", async () => {
  const response = verificationMismatchResponse("Safe Knight", () => {});

  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), {
    error: "Comment does not contain verification code",
  });
});
