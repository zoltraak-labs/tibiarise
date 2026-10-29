import assert from "node:assert/strict";
import test from "node:test";
import {
  ALERT_DWELL_MS,
  emptyAlertQueue,
  enqueueAlerts,
  type LiveAlert,
  tickAlerts,
} from "./alert-queue";

const alert = (id: string, minute: number): LiveAlert => ({
  id,
  type: "LEVEL_UP",
  name: null,
  occurredAt: new Date(Date.UTC(2026, 9, 28, 21, minute)).toISOString(),
});

test("an empty queue shows nothing", () => {
  assert.equal(tickAlerts(emptyAlertQueue, 0).current, null);
});

test("alerts that arrive together show one at a time, oldest first", () => {
  let state = enqueueAlerts(emptyAlertQueue, [alert("b", 44), alert("a", 43)]);
  state = tickAlerts(state, 1000);
  assert.equal(state.current?.alert.id, "a");
  assert.deepEqual(
    state.waiting.map((a) => a.id),
    ["b"],
  );
});

test("each alert stays for the dwell time before the next one", () => {
  let state = enqueueAlerts(emptyAlertQueue, [alert("a", 43), alert("b", 44)]);
  state = tickAlerts(state, 0);
  state = tickAlerts(state, ALERT_DWELL_MS - 1);
  assert.equal(state.current?.alert.id, "a");
  state = tickAlerts(state, ALERT_DWELL_MS);
  assert.equal(state.current?.alert.id, "b");
  state = tickAlerts(state, ALERT_DWELL_MS * 2);
  assert.equal(state.current, null);
});

test("a repeated poll never queues the same alert twice", () => {
  let state = enqueueAlerts(emptyAlertQueue, [alert("a", 43)]);
  state = tickAlerts(state, 0);
  state = enqueueAlerts(state, [alert("a", 43)]);
  assert.equal(state.waiting.length, 0);
});

test("ticking without changes keeps the same state object", () => {
  const state = tickAlerts(enqueueAlerts(emptyAlertQueue, [alert("a", 43)]), 0);
  assert.equal(tickAlerts(state, 10), state);
});
