import assert from "node:assert/strict";
import test from "node:test";
import { formatCompact, formatGoldKk, formatNumber } from "./format";

test("formatNumber groups thousands with a dot in pt-BR", () => {
  assert.equal(formatNumber(1091449230, "pt"), "1.091.449.230");
});

test("formatCompact uses kk in every locale", () => {
  assert.equal(formatCompact(1091449230, "pt"), "1.091 kk");
  assert.equal(formatCompact(2500000, "pt"), "2,5 kk");
  assert.equal(formatCompact(1091449230, "en"), "1,091 kk");
  assert.equal(formatCompact(88500000, "pl"), "88,5 kk");
});

test("XP and gold share the same unit", () => {
  assert.equal(formatCompact(14250000, "pt"), formatGoldKk(14250000, "pt"));
});

test("formatCompact keeps values under one million in full", () => {
  assert.equal(formatCompact(999999, "pt"), "999.999");
});

test("formatGoldKk expresses gold in kk", () => {
  assert.equal(formatGoldKk(14000000, "pt"), "14 kk");
});
