import assert from "node:assert/strict";
import test from "node:test";
import { type AlertCandidate, selectAlerts } from "./alert-filter";

const at = (minute: number) => new Date(Date.UTC(2026, 9, 28, 21, minute, 0));

const event = (overrides: Partial<AlertCandidate> = {}): AlertCandidate => ({
  id: "e1",
  type: "LEVEL_UP",
  name: null,
  occurredAt: at(43),
  receivedAt: at(43),
  backfill: false,
  ...overrides,
});

const defaults = {
  alertsEnabled: true,
  alertTypes: [
    "LEVEL_UP",
    "ACHIEVEMENT",
    "BOSS_DEFEATED",
    "BESTIARY_COMPLETED",
  ],
} as const;

test("default types alert and other types do not", () => {
  const alerts = selectAlerts(
    [
      event({ id: "a", type: "LEVEL_UP" }),
      event({ id: "b", type: "ACHIEVEMENT" }),
      event({ id: "c", type: "BOSS_DEFEATED" }),
      event({ id: "d", type: "BESTIARY_COMPLETED" }),
      event({ id: "e", type: "SKILL_UP" }),
      event({ id: "f", type: "DEATH_PVE" }),
    ],
    { ...defaults, alertTypes: [...defaults.alertTypes] },
  );
  assert.deepEqual(
    alerts.map((a) => a.id),
    ["a", "b", "c", "d"],
  );
});

test("disabled alerts show nothing", () => {
  assert.deepEqual(
    selectAlerts([event()], { alertsEnabled: false, alertTypes: ["LEVEL_UP"] }),
    [],
  );
});

test("imported history never alerts", () => {
  assert.deepEqual(
    selectAlerts([event({ backfill: true })], {
      alertsEnabled: true,
      alertTypes: ["LEVEL_UP"],
    }),
    [],
  );
});

test("events that arrive more than 5 minutes late do not alert", () => {
  const settings = { alertsEnabled: true, alertTypes: ["LEVEL_UP" as const] };
  assert.equal(
    selectAlerts([event({ occurredAt: at(38), receivedAt: at(43) })], settings)
      .length,
    1,
  );
  assert.equal(
    selectAlerts([event({ occurredAt: at(37), receivedAt: at(43) })], settings)
      .length,
    0,
  );
});

test("alerts come oldest first", () => {
  const alerts = selectAlerts(
    [
      event({ id: "late", occurredAt: at(44), receivedAt: at(44) }),
      event({ id: "early", occurredAt: at(43), receivedAt: at(44) }),
    ],
    { alertsEnabled: true, alertTypes: ["LEVEL_UP"] },
  );
  assert.deepEqual(
    alerts.map((a) => a.id),
    ["early", "late"],
  );
});
