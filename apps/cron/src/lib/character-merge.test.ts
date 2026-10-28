import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  decideRename,
  imagesToDrop,
  joinFormerNames,
  mergedOwnership,
  type OwnershipFields,
  snapshotsToDrop,
} from "./character-merge";

const unowned: OwnershipFields = {
  userId: null,
  verified: false,
  verifiedAt: null,
  lastTradedFlag: null,
  verificationAccountCreated: null,
  ownershipCheckedAt: null,
  lapsedOwnerId: null,
  previousOwnerId: null,
};

function owned(userId: string, extra: Partial<OwnershipFields> = {}) {
  return {
    ...unowned,
    userId,
    verified: true,
    verifiedAt: new Date("2026-10-20T12:00:00Z"),
    ...extra,
  };
}

describe("snapshotsToDrop", () => {
  const row = (id: string, dateKey: string | null, observedAt: string) => ({
    id,
    dateKey,
    date: observedAt,
    observedAt: new Date(observedAt),
  });

  it("keeps every row when the cycles don't overlap", () => {
    assert.deepEqual(
      snapshotsToDrop(
        [row("old-1", "2026-10-20", "2026-10-20T09:40:00Z")],
        [row("new-1", "2026-10-27", "2026-10-27T09:40:00Z")],
      ),
      [],
    );
  });

  it("keeps the newer observation of a shared cycle", () => {
    assert.deepEqual(
      snapshotsToDrop(
        [row("old", "2026-10-27", "2026-10-26T22:40:00Z")],
        [row("new", "2026-10-27", "2026-10-27T08:40:00Z")],
      ),
      ["old"],
    );
    assert.deepEqual(
      snapshotsToDrop(
        [row("old", "2026-10-27", "2026-10-27T08:40:00Z")],
        [row("new", "2026-10-27", "2026-10-26T22:40:00Z")],
      ),
      ["new"],
    );
  });

  it("keys legacy rows by the date of their run", () => {
    assert.deepEqual(
      snapshotsToDrop(
        [row("old", null, "2026-09-01T03:00:12.000Z")],
        [row("new", null, "2026-09-01T03:00:15.000Z")],
      ),
      ["old"],
    );
  });
});

describe("mergedOwnership", () => {
  it("keeps the old row's owner when nobody claimed the new name", () => {
    const result = mergedOwnership(owned("alice"), unowned);
    assert.equal(result.userId, "alice");
    assert.equal(result.previousOwnerId, null);
  });

  it("gives the row to whoever verified the new name", () => {
    const result = mergedOwnership(owned("alice"), owned("bob"));
    assert.equal(result.userId, "bob");
    assert.equal(result.verified, true);
    assert.equal(result.previousOwnerId, "alice");
  });

  it("treats a lapsed seller as the previous owner", () => {
    const result = mergedOwnership(
      { ...unowned, lapsedOwnerId: "alice" },
      owned("bob"),
    );
    assert.equal(result.previousOwnerId, "alice");
  });

  it("has no previous owner when the same user holds both names", () => {
    const result = mergedOwnership(owned("alice"), owned("alice"));
    assert.equal(result.userId, "alice");
    assert.equal(result.previousOwnerId, null);
  });

  it("returns only ownership columns", () => {
    const result = mergedOwnership(
      { ...owned("alice"), id: "row-1", name: "Olifans" } as OwnershipFields,
      { ...owned("bob"), id: "row-2", name: "Ol iv er" } as OwnershipFields,
    );
    assert.equal("id" in result, false);
    assert.equal("name" in result, false);
  });
});

describe("imagesToDrop", () => {
  const survivor = [
    { id: "s-avatar", kind: "avatar", storageKey: "a" },
    { id: "s-banner", kind: "banner", storageKey: "b" },
  ];
  const absorbed = [{ id: "n-avatar", kind: "avatar", storageKey: "c" }];

  it("drops the non-owner side on a kind collision", () => {
    assert.deepEqual(
      imagesToDrop(survivor, absorbed, true).map((image) => image.id),
      ["s-avatar"],
    );
    assert.deepEqual(
      imagesToDrop(survivor, absorbed, false).map((image) => image.id),
      ["n-avatar"],
    );
  });
});

describe("decideRename", () => {
  const upstream = {
    name: "Ol iv er",
    world: "Descubra",
    former_names: ["Olifans", "Eryx Berlo"],
  };

  it("retries when TibiaData failed", () => {
    assert.deepEqual(decideRename("Olifans", "failed"), { kind: "retry" });
  });

  it("leaves deleted and unchanged characters alone", () => {
    assert.deepEqual(decideRename("Olifans", null), { kind: "unchanged" });
    assert.deepEqual(decideRename("ol iv er", upstream), {
      kind: "unchanged",
    });
  });

  it("reads a rename from the former names", () => {
    assert.deepEqual(decideRename("Olifans", upstream), {
      kind: "renamed",
      name: "Ol iv er",
      world: "Descubra",
      formerNames: ["Olifans", "Eryx Berlo"],
    });
  });

  it("ignores a different name it cannot tie to the stored one", () => {
    assert.deepEqual(decideRename("Someone Else", upstream), {
      kind: "unchanged",
    });
  });
});

describe("joinFormerNames", () => {
  it("dedupes case-insensitively and never lists the current name", () => {
    assert.deepEqual(
      joinFormerNames(
        "Ol iv er",
        ["Eryx Berlo"],
        ["Olifans", "ol iv er"],
        ["olifans", "Eryx Berlo"],
      ),
      ["Eryx Berlo", "Olifans"],
    );
  });
});
