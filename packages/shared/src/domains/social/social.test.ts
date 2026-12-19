import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BADGE_TIER_ORDER } from "../achievements";
import {
  applyFrameChoice,
  canFollow,
  compareFollowRows,
  followButtonState,
  groupFeedBySave,
  levelBand,
  normalizeHandle,
  sanitizeSocialLinks,
  socialUrl,
  summarizeMutuals,
} from "./index";

describe("social links", () => {
  it("accepts plain usernames and strips @ and pasted links", () => {
    assert.equal(normalizeHandle("twitch", " gitlherme "), "gitlherme");
    assert.equal(normalizeHandle("youtube", "@gitlherme"), "gitlherme");
    assert.equal(
      normalizeHandle("tiktok", "https://www.tiktok.com/@gui.rise?lang=pt"),
      "gui.rise",
    );
    assert.equal(normalizeHandle("x", "twitter.com/gui_rise"), "gui_rise");
    assert.equal(normalizeHandle("kick", ""), "");
  });

  it("rejects other hosts, bad characters and bad lengths", () => {
    assert.equal(normalizeHandle("twitch", "https://evil.com/gui"), null);
    assert.equal(normalizeHandle("twitch", "abc"), null);
    assert.equal(normalizeHandle("x", "waytoolongusername123"), null);
    assert.equal(normalizeHandle("instagram", "a b"), null);
    assert.equal(normalizeHandle("twitch", "javascript:alert(1)"), null);
  });

  it("builds the link and drops invalid entries", () => {
    assert.equal(socialUrl("youtube", "gui"), "https://youtube.com/@gui");
    assert.deepEqual(
      sanitizeSocialLinks({ twitch: "gitlherme", kick: "x", bogus: "a" }),
      { twitch: "gitlherme" },
    );
    assert.deepEqual(sanitizeSocialLinks(null), {});
  });
});

describe("follow rules", () => {
  const base = {
    followerId: "a",
    followedId: "b",
    followerOwnerId: "u1",
    actingUserId: "u1",
  };
  it("blocks self-follow and characters the user does not own", () => {
    assert.equal(canFollow(base).ok, true);
    assert.deepEqual(canFollow({ ...base, followedId: "a" }), {
      ok: false,
      reason: "self",
    });
    assert.deepEqual(canFollow({ ...base, actingUserId: "u2" }), {
      ok: false,
      reason: "not_owner",
    });
    assert.equal(canFollow({ ...base, followerOwnerId: null }).ok, false);
  });

  it("puts followed characters first, then newest", () => {
    const rows = [
      { name: "B", viewerFollows: false, followedAt: "2026-03-02" },
      { name: "A", viewerFollows: true, followedAt: "2026-01-01" },
      { name: "C", viewerFollows: false, followedAt: "2026-03-03" },
    ].sort(compareFollowRows);
    assert.deepEqual(
      rows.map((r) => r.name),
      ["A", "C", "B"],
    );
  });

  it("has four button states", () => {
    const own = { isOwnCharacter: true, following: false, hovering: false };
    assert.equal(followButtonState(own), "you");
    assert.equal(
      followButtonState({ ...own, isOwnCharacter: false }),
      "follow",
    );
    assert.equal(
      followButtonState({
        isOwnCharacter: false,
        following: true,
        hovering: false,
      }),
      "following",
    );
    assert.equal(
      followButtonState({
        isOwnCharacter: false,
        following: true,
        hovering: true,
      }),
      "unfollow",
    );
  });

  it("summarizes mutuals", () => {
    assert.deepEqual(summarizeMutuals(["A", "B", "C", "D"]), {
      names: ["A", "B"],
      more: 2,
    });
    assert.deepEqual(summarizeMutuals([]), { names: [], more: 0 });
  });
});

describe("feed", () => {
  it("groups by server save, newest first, and filters", () => {
    const events = [
      { type: "level", characterName: "B", dateKey: "2026-03-01", value: "10" },
      { type: "record", characterName: "A", dateKey: "2026-03-02", value: "5" },
      { type: "level", characterName: "A", dateKey: "2026-03-02", value: "7" },
    ] as const;
    const groups = groupFeedBySave([...events]);
    assert.deepEqual(
      groups.map((g) => g.dateKey),
      ["2026-03-02", "2026-03-01"],
    );
    assert.equal(groups[0].events[0].type, "record");
    assert.equal(groupFeedBySave([...events], "level").length, 2);
    assert.equal(groupFeedBySave([...events], "achievement").length, 0);
  });

  it("computes the level band", () => {
    assert.deepEqual(levelBand(100), { min: 85, max: 115 });
    assert.equal(levelBand(1).min, 1);
  });
});

describe("frame choice", () => {
  const order = BADGE_TIER_ORDER;
  it("never goes above the earned tier", () => {
    assert.equal(applyFrameChoice("veterano", "novato", order), "novato");
    assert.equal(applyFrameChoice("novato", "mestre", order), "novato");
    assert.equal(applyFrameChoice("veterano", null, order), "veterano");
    assert.equal(applyFrameChoice("veterano", "none", order), "none");
  });
});
