import assert from "node:assert/strict";
import test from "node:test";
import { knownLocale, loginEvents } from "./login-events";

test("a returning session without a remembered method sends nothing", () => {
  assert.deepEqual(
    loginEvents({ method: null, newAccount: true, locale: "pt" }),
    [],
  );
});

test("a login to an existing account sends only login_completed", () => {
  assert.deepEqual(
    loginEvents({ method: "google", newAccount: false, locale: "pt" }),
    [{ name: "login_completed", properties: { method: "google" } }],
  );
});

test("the sign-in that creates the account also sends signup_completed", () => {
  assert.deepEqual(
    loginEvents({ method: "email", newAccount: true, locale: "pt" }),
    [
      { name: "login_completed", properties: { method: "email" } },
      {
        name: "signup_completed",
        properties: { method: "email", locale: "pt" },
      },
    ],
  );
});

test("knownLocale keeps site locales and falls back to en", () => {
  assert.equal(knownLocale("pt"), "pt");
  assert.equal(knownLocale("pl"), "pl");
  assert.equal(knownLocale("dashboard"), "en");
  assert.equal(knownLocale(undefined), "en");
});
