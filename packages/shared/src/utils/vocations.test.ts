import assert from "node:assert/strict";
import test from "node:test";
import { vocationFamily, vocationFamilyMembers } from "./vocations";

test("promoted and base vocations share one family", () => {
  assert.equal(vocationFamily("Paladin"), "paladin");
  assert.equal(vocationFamily("Royal Paladin"), "paladin");
  assert.equal(vocationFamily("Knight"), "knight");
  assert.equal(vocationFamily("Elite Knight"), "knight");
  assert.equal(vocationFamily("Sorcerer"), "sorcerer");
  assert.equal(vocationFamily("Master Sorcerer"), "sorcerer");
  assert.equal(vocationFamily("Druid"), "druid");
  assert.equal(vocationFamily("Elder Druid"), "druid");
  assert.equal(vocationFamily("Monk"), "monk");
  assert.equal(vocationFamily("Exalted Monk"), "monk");
});

test("matching is case and whitespace insensitive", () => {
  assert.equal(vocationFamily("  royal paladin  "), "paladin");
  assert.equal(vocationFamily("ELITE KNIGHT"), "knight");
});

test("unranked vocations return null rather than a default family", () => {
  assert.equal(vocationFamily("None"), null);
  assert.equal(vocationFamily("none"), null);
  assert.equal(vocationFamily(""), null);
  assert.equal(vocationFamily(undefined), null);
  assert.equal(vocationFamily(null), null);
  assert.equal(vocationFamily("Necromancer"), null);
});

test("family members list every vocation that ranks together", () => {
  assert.deepEqual(vocationFamilyMembers("Royal Paladin"), [
    "Paladin",
    "Royal Paladin",
  ]);
  assert.deepEqual(vocationFamilyMembers("None"), []);
});
