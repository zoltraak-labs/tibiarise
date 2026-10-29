import assert from "node:assert/strict";
import test from "node:test";
import {
  getOnboardingView,
  type OnboardingProgress,
  type OnboardingState,
  toOnboardingProgress,
} from "./onboarding";

const nothing: OnboardingProgress = {
  verify: false,
  companion: false,
  overlay: false,
  party: false,
  profit: false,
};

const state = (overrides: Partial<OnboardingState> = {}): OnboardingState => ({
  started: false,
  dismissed: false,
  progress: nothing,
  ...overrides,
});

test("a brand-new account sees the welcome and the checklist", () => {
  const view = getOnboardingView(state());
  assert.equal(view.showWelcome, true);
  assert.equal(view.showChecklist, true);
});

test("once started, the welcome stays closed and the checklist stays", () => {
  const view = getOnboardingView(state({ started: true }));
  assert.equal(view.showWelcome, false);
  assert.equal(view.showChecklist, true);
});

test("a dismissed guide shows nothing, verified or not", () => {
  for (const verify of [false, true]) {
    const view = getOnboardingView(
      state({
        started: true,
        dismissed: true,
        progress: { ...nothing, verify },
      }),
    );
    assert.equal(view.showWelcome, false);
    assert.equal(view.showChecklist, false);
  }
  const neverStarted = getOnboardingView(state({ dismissed: true }));
  assert.equal(neverStarted.showWelcome, false);
  assert.equal(neverStarted.showChecklist, false);
});

test("an account that already has a verified character never gets it unasked", () => {
  const view = getOnboardingView(
    state({ progress: { ...nothing, verify: true } }),
  );
  assert.equal(view.showWelcome, false);
  assert.equal(view.showChecklist, false);
});

test("a started guide stays up after the character is verified", () => {
  const view = getOnboardingView(
    state({ started: true, progress: { ...nothing, verify: true } }),
  );
  assert.equal(view.showWelcome, false);
  assert.equal(view.showChecklist, true);
});

test("steps come in order: verify, companion, overlay, party, profit", () => {
  assert.deepEqual(
    getOnboardingView(state()).steps.map((step) => step.id),
    ["verify", "companion", "overlay", "party", "profit"],
  );
});

test("before verification, verify is current and every other step is locked", () => {
  const view = getOnboardingView(state());
  assert.deepEqual(
    view.steps.map(({ id, done, locked, current }) => ({
      id,
      done,
      locked,
      current,
    })),
    [
      { id: "verify", done: false, locked: false, current: true },
      { id: "companion", done: false, locked: true, current: false },
      { id: "overlay", done: false, locked: true, current: false },
      { id: "party", done: false, locked: true, current: false },
      { id: "profit", done: false, locked: true, current: false },
    ],
  );
  assert.equal(view.completed, 0);
  assert.equal(view.total, 5);
  assert.equal(view.canFinish, false);
});

test("a paired Companion without a verified character is still locked, not done", () => {
  const view = getOnboardingView(
    state({ progress: { ...nothing, companion: true } }),
  );
  const companion = view.steps.find((step) => step.id === "companion");
  assert.deepEqual(companion, {
    id: "companion",
    done: false,
    locked: true,
    current: false,
  });
  assert.equal(view.completed, 0);
});

test("after verification, the first unfinished step is current and progress counts", () => {
  const view = getOnboardingView(
    state({
      started: true,
      progress: { ...nothing, verify: true, companion: true, party: true },
    }),
  );
  assert.deepEqual(
    view.steps.map(({ id, done, locked, current }) => ({
      id,
      done,
      locked,
      current,
    })),
    [
      { id: "verify", done: true, locked: false, current: false },
      { id: "companion", done: true, locked: false, current: false },
      { id: "overlay", done: false, locked: false, current: true },
      { id: "party", done: true, locked: false, current: false },
      { id: "profit", done: false, locked: false, current: false },
    ],
  );
  assert.equal(view.completed, 3);
  assert.equal(view.canFinish, true);
});

test("with everything done no step is current", () => {
  const view = getOnboardingView(
    state({
      started: true,
      progress: {
        verify: true,
        companion: true,
        overlay: true,
        party: true,
        profit: true,
      },
    }),
  );
  assert.equal(
    view.steps.some((step) => step.current),
    false,
  );
  assert.equal(view.completed, 5);
});

test("progress reads each step from the account's records", () => {
  const none = {
    verifiedCharacters: 0,
    pairedDevices: 0,
    overlayConfigs: 0,
    activeParties: 0,
    profitEntries: 0,
  };
  assert.deepEqual(toOnboardingProgress(none), nothing);
  assert.deepEqual(
    toOnboardingProgress({
      verifiedCharacters: 2,
      pairedDevices: 1,
      overlayConfigs: 1,
      activeParties: 3,
      profitEntries: 7,
    }),
    { verify: true, companion: true, overlay: true, party: true, profit: true },
  );
  assert.deepEqual(toOnboardingProgress({ ...none, verifiedCharacters: 1 }), {
    ...nothing,
    verify: true,
  });
  assert.deepEqual(toOnboardingProgress({ ...none, pairedDevices: 1 }), {
    ...nothing,
    companion: true,
  });
  assert.deepEqual(toOnboardingProgress({ ...none, overlayConfigs: 1 }), {
    ...nothing,
    overlay: true,
  });
  assert.deepEqual(toOnboardingProgress({ ...none, activeParties: 1 }), {
    ...nothing,
    party: true,
  });
  assert.deepEqual(toOnboardingProgress({ ...none, profitEntries: 1 }), {
    ...nothing,
    profit: true,
  });
});
