import assert from "node:assert/strict";
import test from "node:test";
import {
  authenticateDevice,
  generatePairingCode,
  hashSecret,
  normalizePairingCode,
  readBearerToken,
} from "./companion-auth";

const fakeDb = (device: unknown) =>
  ({
    companionDevice: {
      findUnique: async (args: { where: { tokenHash: string } }) =>
        args.where.tokenHash === hashSecret("good-token") ? device : null,
    },
  }) as never;

const withAuth = (value?: string) =>
  new Request("http://test/api", {
    headers: value ? { authorization: value } : {},
  });

test("pairing codes are 8 unambiguous characters split by a dash", () => {
  for (let i = 0; i < 200; i++) {
    const code = generatePairingCode();
    assert.match(code, /^[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/);
  }
});

test("pairing codes use the picker for every character", () => {
  assert.equal(
    generatePairingCode(() => 0),
    "2222-2222",
  );
});

test("typed codes are normalized regardless of case, dash or spaces", () => {
  assert.equal(normalizePairingCode("k7qm4xpa"), "K7QM-4XPA");
  assert.equal(normalizePairingCode(" K7QM - 4XPA "), "K7QM-4XPA");
});

test("codes with ambiguous characters or the wrong length are rejected", () => {
  assert.equal(normalizePairingCode("K7QM-4XP"), null);
  assert.equal(normalizePairingCode("K7QM-4XPA9"), null);
  assert.equal(normalizePairingCode("O1IL-4XPA"), null);
});

test("hashes are deterministic and never the raw value", () => {
  assert.equal(hashSecret("abc"), hashSecret("abc"));
  assert.notEqual(hashSecret("abc"), "abc");
  assert.notEqual(hashSecret("abc"), hashSecret("abd"));
});

test("bearer tokens are read only from a well-formed header", () => {
  assert.equal(readBearerToken(withAuth("Bearer tok")), "tok");
  assert.equal(readBearerToken(withAuth("bearer tok")), "tok");
  assert.equal(readBearerToken(withAuth("Basic tok")), null);
  assert.equal(readBearerToken(withAuth()), null);
});

test("a paired device authenticates", async () => {
  const device = await authenticateDevice(
    withAuth("Bearer good-token"),
    fakeDb({ id: "d1", userId: "u1", status: "PAIRED" }),
  );
  assert.deepEqual(device, { id: "d1", userId: "u1" });
});

test("missing, unknown and revoked tokens do not authenticate", async () => {
  const paired = fakeDb({ id: "d1", userId: "u1", status: "PAIRED" });
  assert.equal(await authenticateDevice(withAuth(), paired), null);
  assert.equal(await authenticateDevice(withAuth("Bearer nope"), paired), null);
  const revoked = fakeDb({ id: "d1", userId: "u1", status: "REVOKED" });
  assert.equal(
    await authenticateDevice(withAuth("Bearer good-token"), revoked),
    null,
  );
});
