import assert from "node:assert/strict";
import test from "node:test";
import { createServerAnalytics } from "./server-events";

function setup(
  user: { email: string; analyticsConsent: boolean | null } | null,
) {
  const sent: {
    distinctId: string;
    event: string;
    properties: Record<string, unknown>;
  }[] = [];
  let flushed = 0;
  const capture = createServerAnalytics({
    client: {
      capture: (message) => sent.push(message),
      flush: async () => {
        flushed += 1;
      },
    },
    findUser: async () => user,
    idFor: async (email) => `u_${email}`,
  });
  return { capture, sent, flushed: () => flushed };
}

test("an event goes out under the person's id when they accepted", async () => {
  const { capture, sent, flushed } = setup({
    email: "a@b.c",
    analyticsConsent: true,
  });
  const result = await capture({ userId: "user-1" }, "overlay_active_day", {
    surface: "overlay",
    alerts_enabled: true,
  });
  assert.equal(result, true);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].distinctId, "u_a@b.c");
  assert.equal(sent[0].event, "overlay_active_day");
  assert.deepEqual(sent[0].properties, {
    surface: "overlay",
    alerts_enabled: true,
    origin: "server",
  });
  assert.equal(flushed(), 1);
});

test("nothing is sent without a yes: declined, unknown or no account", async () => {
  for (const user of [
    { email: "a@b.c", analyticsConsent: false },
    { email: "a@b.c", analyticsConsent: null },
    null,
  ]) {
    const { capture, sent } = setup(user);
    assert.equal(
      await capture({ userId: "user-1" }, "party_joined", {
        surface: "dashboard",
        member_count: 2,
      }),
      false,
    );
    assert.equal(sent.length, 0);
  }
});

test("an event can be addressed by the email a session carries", async () => {
  const lookups: unknown[] = [];
  const capture = createServerAnalytics({
    client: { capture: () => undefined, flush: async () => undefined },
    findUser: async (who) => {
      lookups.push(who);
      return { email: "a@b.c", analyticsConsent: true };
    },
    idFor: async () => "u_x",
  });
  assert.equal(
    await capture({ email: "a@b.c" }, "verification_started", {
      surface: "dashboard",
    }),
    true,
  );
  assert.deepEqual(lookups, [{ email: "a@b.c" }]);
});

test("without a PostHog client every call does nothing", async () => {
  const capture = createServerAnalytics({
    client: null,
    findUser: async () => {
      throw new Error("must not look anyone up");
    },
    idFor: async () => "x",
  });
  assert.equal(
    await capture({ userId: "u" }, "hunt_logged", {
      surface: "dashboard",
      source: "site",
      context: "solo",
    }),
    false,
  );
});
