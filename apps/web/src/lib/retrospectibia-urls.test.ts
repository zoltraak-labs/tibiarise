import assert from "node:assert/strict";
import test from "node:test";
import type { StoryCard } from "@/domains/retrospectibia";
import { retrospectibiaUrls, storyVersion } from "./retrospectibia-urls";

const xp = (total: number): StoryCard => ({
  id: "xp",
  total,
  equivalentLevel: 1,
  saves: 1,
  includesGaps: false,
});

test("the image URL changes with the numbers and only with them", () => {
  const url = (cards: StoryCard[]) =>
    retrospectibiaUrls("Gui", "pt", storyVersion(cards)).story;
  assert.equal(url([xp(10)]), url([xp(10)]));
  assert.notEqual(url([xp(10)]), url([xp(38)]));
});

test("the owner's private numbers never reach the version", () => {
  const profit: StoryCard = {
    id: "profit",
    net: 5,
    hunts: 1,
    minutes: 1,
    xp: null,
    best: null,
  };
  assert.equal(storyVersion([xp(10), profit]), storyVersion([xp(10)]));
});
