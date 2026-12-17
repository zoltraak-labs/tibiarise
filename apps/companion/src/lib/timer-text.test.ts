import assert from "node:assert/strict";
import test from "node:test";
import { countdownText, durationText, parseTimer } from "./timer-text.ts";

test("a name and a time are told apart", () => {
  const cases: [string, string, number][] = [
    ["Utito Tempo 10s", "Utito Tempo", 10],
    ["Utito Tempo 10", "Utito Tempo", 10],
    ["Life Ring 20min", "Life Ring", 1200],
    ["Life Ring 20 minutos", "Life Ring", 1200],
    ["Ring of Healing 7m30", "Ring of Healing", 450],
    ["Ring of Healing 7min 30s", "Ring of Healing", 450],
    ["Boss 1h30", "Boss", 5400],
    ["Boss 20h", "Boss", 72_000],
    ["Boss 2 10m", "Boss 2", 600],
    ["Prey 1:30", "Prey", 90],
    ["Prey 1:00:00", "Prey", 3600],
    ["45s", "", 45],
  ];
  for (const [text, name, seconds] of cases)
    assert.deepEqual(parseTimer(text), { name, seconds }, text);
});

test("text with no usable time is refused", () => {
  for (const text of [
    "",
    "Utito",
    "Utito 0s",
    "Boss 25h",
    "Anel2",
    "Prey 1:75",
  ])
    assert.equal(parseTimer(text), null, text);
});

test("times read the way players say them", () => {
  assert.equal(durationText(10), "10s");
  assert.equal(durationText(450), "7min 30s");
  assert.equal(durationText(72_000), "20h");
  assert.equal(countdownText(9_400), "9,4");
  assert.equal(countdownText(10_000), "0:10");
  assert.equal(countdownText(65_000), "1:05");
  assert.equal(countdownText(7_200_000), "2:00:00");
  assert.equal(countdownText(0), "0:00");
});
