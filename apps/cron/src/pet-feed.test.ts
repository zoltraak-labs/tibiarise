import assert from "node:assert/strict";
import test from "node:test";
import { isRiselingsEnabled } from "./pet-feed";

test("isRiselingsEnabled defaults to true when unset or empty", () => {
  assert.equal(isRiselingsEnabled({}), true);
  assert.equal(isRiselingsEnabled({ RISELINGS_ENABLED: "" }), true);
});

test("isRiselingsEnabled is true when enabled", () => {
  assert.equal(isRiselingsEnabled({ RISELINGS_ENABLED: "1" }), true);
  assert.equal(isRiselingsEnabled({ RISELINGS_ENABLED: "true" }), true);
  assert.equal(isRiselingsEnabled({ RISELINGS_ENABLED: "TRUE" }), true);
  assert.equal(isRiselingsEnabled({ RISELINGS_ENABLED: " true " }), true);
});

test("isRiselingsEnabled is false only when explicitly disabled", () => {
  assert.equal(isRiselingsEnabled({ RISELINGS_ENABLED: "0" }), false);
  assert.equal(isRiselingsEnabled({ RISELINGS_ENABLED: "false" }), false);
  assert.equal(isRiselingsEnabled({ RISELINGS_ENABLED: "FALSE" }), false);
  assert.equal(isRiselingsEnabled({ RISELINGS_ENABLED: " false " }), false);
});
