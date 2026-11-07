import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  type CandidateRow,
  chooseSurvivor,
  ownerConflict,
} from "./merge-duplicate-characters";

function row(overrides: Partial<CandidateRow> & { id: string }): CandidateRow {
  return {
    name: overrides.id,
    userId: null,
    verified: false,
    history: 0,
    experience: BigInt(0),
    createdAt: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  };
}

describe("duplicate character survivor", () => {
  it("prefers the owned row over a richer history", () => {
    const owned = row({ id: "b", userId: "user-1" });
    const rich = row({ id: "a", history: 300 });
    assert.equal(chooseSurvivor([rich, owned]).id, "b");
  });

  it("then prefers verified, then history, then experience", () => {
    assert.equal(
      chooseSurvivor([
        row({ id: "a", history: 9 }),
        row({ id: "b", verified: true }),
      ]).id,
      "b",
    );
    assert.equal(
      chooseSurvivor([
        row({ id: "a", history: 1 }),
        row({ id: "b", history: 2 }),
      ]).id,
      "b",
    );
    assert.equal(
      chooseSurvivor([
        row({ id: "a", experience: BigInt(5) }),
        row({ id: "b", experience: BigInt(6) }),
      ]).id,
      "b",
    );
  });

  it("falls back to the oldest, then the lowest id, whatever the input order", () => {
    const older = row({ id: "z", createdAt: new Date("2025-01-01T00:00:00Z") });
    const newer = row({ id: "a" });
    assert.equal(chooseSurvivor([newer, older]).id, "z");
    assert.equal(chooseSurvivor([row({ id: "b" }), row({ id: "a" })]).id, "a");
    assert.equal(chooseSurvivor([row({ id: "a" }), row({ id: "b" })]).id, "a");
  });

  it("reports rows owned by different users", () => {
    assert.deepEqual(
      ownerConflict([
        row({ id: "a", userId: "u1" }),
        row({ id: "b", userId: "u2" }),
        row({ id: "c" }),
      ]),
      ["u1", "u2"],
    );
    assert.equal(
      ownerConflict([
        row({ id: "a", userId: "u1" }),
        row({ id: "b", userId: "u1" }),
      ]),
      null,
    );
  });
});
