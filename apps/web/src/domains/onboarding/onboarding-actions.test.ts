import assert from "node:assert/strict";
import test from "node:test";
import { getOnboardingView } from "./onboarding";
import { createOnboardingActions, type OnboardingDb } from "./onboarding-actions";

type StoredUser = {
  email: string;
  onboardingStartedAt: Date | null;
  onboardingDismissedAt: Date | null;
};

/** In-memory User table with Prisma's upsert semantics. */
function fakeDb(initial: StoredUser[] = []) {
  const users = new Map(initial.map((user) => [user.email, { ...user }]));
  const db: OnboardingDb = {
    user: {
      async upsert({ where, create, update }) {
        const existing = users.get(where.email);
        if (existing) {
          Object.assign(existing, update);
        } else {
          users.set(where.email, {
            onboardingStartedAt: null,
            onboardingDismissedAt: null,
            ...create,
          });
        }
        return {};
      },
    },
  };
  return { db, users };
}

const T0 = new Date("2026-10-28T20:00:00.000Z");
const T1 = new Date("2026-10-29T20:00:00.000Z");
const EMAIL = "new.player@example.test";

const actionsFor = (
  db: OnboardingDb,
  email: string | null = EMAIL,
  now = T1,
) => createOnboardingActions({ db, getEmail: async () => email, now: () => now });

const asState = (user: StoredUser | undefined, verify = false) => ({
  started: Boolean(user?.onboardingStartedAt),
  dismissed: Boolean(user?.onboardingDismissedAt),
  progress: {
    verify,
    companion: false,
    overlay: false,
    party: false,
    profit: false,
  },
});

test("start creates the missing User row with the start time", async () => {
  const { db, users } = fakeDb();
  assert.deepEqual(await actionsFor(db).start(), { ok: true });
  assert.deepEqual(users.get(EMAIL), {
    email: EMAIL,
    onboardingStartedAt: T1,
    onboardingDismissedAt: null,
  });
});

test("after start the welcome stays closed and the checklist shows", async () => {
  const { db, users } = fakeDb();
  await actionsFor(db).start();
  const view = getOnboardingView(asState(users.get(EMAIL)));
  assert.equal(view.showWelcome, false);
  assert.equal(view.showChecklist, true);
});

test("skip creates the missing User row and hides the guide", async () => {
  const { db, users } = fakeDb();
  assert.deepEqual(await actionsFor(db).dismiss(), { ok: true });
  const user = users.get(EMAIL);
  assert.equal(user?.onboardingDismissedAt, T1);
  const view = getOnboardingView(asState(user));
  assert.equal(view.showWelcome, false);
  assert.equal(view.showChecklist, false);
});

test("finish on an existing user keeps its start time and sets the dismissal", async () => {
  const { db, users } = fakeDb([
    { email: EMAIL, onboardingStartedAt: T0, onboardingDismissedAt: null },
  ]);
  await actionsFor(db).dismiss();
  assert.deepEqual(users.get(EMAIL), {
    email: EMAIL,
    onboardingStartedAt: T0,
    onboardingDismissedAt: T1,
  });
});

test("reopen clears the dismissal and shows the checklist, not the welcome", async () => {
  const { db, users } = fakeDb([
    { email: EMAIL, onboardingStartedAt: T0, onboardingDismissedAt: T0 },
  ]);
  assert.deepEqual(await actionsFor(db).reopen(), { ok: true });
  const user = users.get(EMAIL);
  assert.equal(user?.onboardingDismissedAt, null);
  assert.equal(user?.onboardingStartedAt, T1);
  const view = getOnboardingView(asState(user, true));
  assert.equal(view.showWelcome, false);
  assert.equal(view.showChecklist, true);
});

test("reopen works for a verified user who never started the guide", async () => {
  const { db, users } = fakeDb([
    { email: EMAIL, onboardingStartedAt: null, onboardingDismissedAt: null },
  ]);
  await actionsFor(db).reopen();
  const view = getOnboardingView(asState(users.get(EMAIL), true));
  assert.equal(view.showWelcome, false);
  assert.equal(view.showChecklist, true);
});

test("signed out, every action returns ok false and writes nothing", async () => {
  const { db, users } = fakeDb();
  const actions = actionsFor(db, null);
  assert.deepEqual(await actions.start(), { ok: false });
  assert.deepEqual(await actions.dismiss(), { ok: false });
  assert.deepEqual(await actions.reopen(), { ok: false });
  assert.equal(users.size, 0);
});

test("a failed write returns ok false instead of throwing", async () => {
  const db: OnboardingDb = {
    user: {
      upsert: async () => {
        throw new Error("connection lost");
      },
    },
  };
  const original = console.error;
  console.error = () => {};
  try {
    assert.deepEqual(await actionsFor(db).dismiss(), { ok: false });
  } finally {
    console.error = original;
  }
});
