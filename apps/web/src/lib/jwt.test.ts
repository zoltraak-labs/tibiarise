import assert from "node:assert/strict";
import test from "node:test";
import { signInviteToken, verifyInviteToken } from "./jwt";

function withEnv(
  env: { AUTH_SECRET?: string; NEXTAUTH_SECRET?: string },
  run: () => Promise<void>,
) {
  return async () => {
    const saved = {
      AUTH_SECRET: process.env.AUTH_SECRET,
      NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET,
    };
    for (const key of ["AUTH_SECRET", "NEXTAUTH_SECRET"] as const) {
      if (env[key] === undefined) delete process.env[key];
      else process.env[key] = env[key];
    }
    try {
      await run();
    } finally {
      for (const key of ["AUTH_SECRET", "NEXTAUTH_SECRET"] as const) {
        if (saved[key] === undefined) delete process.env[key];
        else process.env[key] = saved[key];
      }
    }
  };
}

test(
  "invite tokens sign and verify with only AUTH_SECRET set",
  withEnv({ AUTH_SECRET: "auth-secret" }, async () => {
    const token = await signInviteToken("party-1", "code-1");
    assert.deepEqual(await verifyInviteToken(token), {
      partyId: "party-1",
      inviteCode: "code-1",
    });
  }),
);

test(
  "invite tokens fall back to NEXTAUTH_SECRET",
  withEnv({ NEXTAUTH_SECRET: "legacy-secret" }, async () => {
    const token = await signInviteToken("party-1", "code-1");
    assert.equal((await verifyInviteToken(token))?.partyId, "party-1");
  }),
);

test(
  "AUTH_SECRET wins over NEXTAUTH_SECRET",
  withEnv({ AUTH_SECRET: "a", NEXTAUTH_SECRET: "b" }, async () => {
    const token = await signInviteToken("party-1", "code-1");
    delete process.env.AUTH_SECRET;
    assert.equal(await verifyInviteToken(token), null);
  }),
);

test(
  "signing without any secret throws",
  withEnv({}, async () => {
    await assert.rejects(signInviteToken("p", "c"), /AUTH_SECRET/);
  }),
);
