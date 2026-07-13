import assert from "node:assert";
import { test } from "node:test";
import {
  CAP_MULT,
  CARNAGE_CAP_MULT,
  CHARM_MECHANICS,
  OVER_TARGET_FRACTION,
} from "./mechanics.js";

test("constants are correctly defined", () => {
  assert.strictEqual(CAP_MULT, 2);
  assert.strictEqual(CARNAGE_CAP_MULT, 6);
  assert.strictEqual(OVER_TARGET_FRACTION, 0.08);
});

test("every catalog charm has a mechanics entry", () => {
  const expectedCharms = [
    "carnage",
    "curse",
    "divineWrath",
    "dodge",
    "enflame",
    "freeze",
    "lowBlow",
    "overpower",
    "overflux",
    "parry",
    "poison",
    "savageBlow",
    "wound",
    "zap",
  ];

  for (const id of expectedCharms) {
    const charm = CHARM_MECHANICS[id];
    assert.ok(charm, `Missing mechanics for ${id}`);
    assert.strictEqual(charm.id, id);
  }
});

test("every charm has correct offensive/defensive classification", () => {
  const expectedCharms = [
    "carnage",
    "curse",
    "divineWrath",
    "dodge",
    "enflame",
    "freeze",
    "lowBlow",
    "overpower",
    "overflux",
    "parry",
    "poison",
    "savageBlow",
    "wound",
    "zap",
  ];

  for (const id of expectedCharms) {
    const charm = CHARM_MECHANICS[id];
    if (["dodge", "parry", "lowBlow", "savageBlow"].includes(id)) {
      assert.strictEqual(charm.offensive, false);
      if (["dodge", "parry"].includes(id)) {
        assert.strictEqual(charm.kind, "defensive");
      } else {
        assert.strictEqual(charm.kind, "crit");
      }
    } else {
      assert.strictEqual(charm.offensive, true);
      if (id === "carnage") {
        assert.strictEqual(charm.kind, "aoe-onkill");
        assert.strictEqual(charm.element, "physical");
      } else if (id === "overpower") {
        assert.strictEqual(charm.kind, "self-health");
      } else if (id === "overflux") {
        assert.strictEqual(charm.kind, "self-mana");
      } else {
        assert.strictEqual(charm.kind, "elemental");
        assert.ok(charm.element);
      }
    }
  }
});
