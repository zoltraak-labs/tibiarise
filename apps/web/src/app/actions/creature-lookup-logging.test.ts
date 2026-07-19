import assert from "node:assert/strict";
import test from "node:test";
import { logCreatureLookupFailure } from "./creature-lookup-logging";

test("known missing creatures are warnings", () => {
  const warnings: unknown[] = [];
  const errors: unknown[] = [];

  logCreatureLookupFailure(404, "Missing Creature", {
    warn: (...args) => warnings.push(args),
    error: (...args) => errors.push(args),
  });

  assert.equal(warnings.length, 1);
  assert.equal(errors.length, 0);
});

test("unexpected TibiaWiki failures remain errors", () => {
  const warnings: unknown[] = [];
  const errors: unknown[] = [];

  logCreatureLookupFailure(503, "Unavailable Creature", {
    warn: (...args) => warnings.push(args),
    error: (...args) => errors.push(args),
  });

  assert.equal(warnings.length, 0);
  assert.equal(errors.length, 1);
});
