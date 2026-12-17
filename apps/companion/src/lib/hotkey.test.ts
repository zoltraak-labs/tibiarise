import assert from "node:assert/strict";
import test from "node:test";
import { fromKeys, normalize } from "./hotkey.ts";

const press = (code: string, keys: Partial<KeyboardEvent> = {}) =>
  fromKeys({
    code,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    metaKey: false,
    ...keys,
  });

test("a timer can use the same plain key as its spell", () => {
  assert.equal(press("Digit5").value, "5");
  assert.equal(press("KeyQ").value, "Q");
  assert.equal(press("F9").value, "F9");
  assert.equal(
    press("KeyS", { ctrlKey: true, shiftKey: true }).value,
    "Ctrl+Shift+S",
  );
});

test("keys the game and the chat cannot do without are refused alone", () => {
  for (const code of ["Enter", "Backspace", "Space", "ArrowUp"]) {
    assert.equal(press(code).value, null, code);
    assert.ok(press(code).problem, code);
  }
  assert.equal(press("ArrowUp", { altKey: true }).value, "Alt+ArrowUp");
  assert.equal(press("ControlLeft").value, null);
});

test("the same combination compares equal whatever the spelling", () => {
  assert.equal(normalize("shift+ctrl+s"), normalize("Ctrl+Shift+S"));
});
