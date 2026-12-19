import assert from "node:assert/strict";
import test from "node:test";
import {
  buildChatReply,
  buildLastHunt,
  chatSnippet,
  clampOpacity,
  clampPosition,
  cleanOverlayName,
  DEFAULT_LAYOUT,
  isOverlayColor,
  LAST_HUNT_MAX_AGE_MS,
  overlaySnapshot,
  parseChatCommand,
  parseColor,
  parseLayout,
  parseLook,
  withTestAlert,
} from ".";

test("blocks saved as booleans keep their look", () => {
  const layout = parseLayout({ goal: true, latestAchievement: false });
  assert.deepEqual(layout.goal, { on: true, size: "m", corner: "tr" });
  assert.equal(layout.latestAchievement.on, false);
  // An unset character bar was shown before the layout existed.
  assert.equal(layout.characterBar.on, true);
  assert.equal(layout.personalRecord.on, false);
  assert.equal(layout.lastHunt.on, false);
});

test("an empty or broken value reads as the old default", () => {
  for (const input of [null, "x", 3, {}]) {
    const layout = parseLayout(input);
    assert.equal(layout.characterBar.on, true);
    assert.equal(layout.goal.on, false);
  }
});

test("layout keeps valid size and corner and drops the rest", () => {
  const layout = parseLayout({
    goal: { on: true, size: "l", corner: "bl" },
    lastHunt: { on: true, size: "huge", corner: "middle" },
    extra: { on: true },
  });
  assert.deepEqual(layout.goal, { on: true, size: "l", corner: "bl" });
  assert.deepEqual(layout.lastHunt, { on: true, size: "m", corner: "tl" });
  assert.equal("extra" in layout, false);
});

test("the default layout round-trips", () => {
  assert.deepEqual(parseLayout(DEFAULT_LAYOUT), DEFAULT_LAYOUT);
});

test("colours are presets or six-digit hex", () => {
  assert.equal(isOverlayColor("gold"), true);
  assert.equal(isOverlayColor("#FF00aa"), true);
  assert.equal(isOverlayColor("#fff"), false);
  assert.equal(isOverlayColor("red"), false);
  assert.equal(isOverlayColor("#ff00aa; background:url(x)"), false);
  assert.equal(parseColor("#FF00AA"), "#ff00aa");
  assert.equal(parseColor("nope"), "vocation");
});

test("opacity and name are clamped", () => {
  assert.equal(clampOpacity(140), 100);
  assert.equal(clampOpacity(-3), 0);
  assert.equal(clampOpacity(42.6), 43);
  assert.equal(clampOpacity("50"), 85);
  assert.equal(cleanOverlayName("   "), "Overlay");
  assert.equal(cleanOverlayName("a".repeat(60)).length, 40);
});

const now = Date.UTC(2026, 10, 3, 22, 0, 0);

test("the last hunt has hourly rates", () => {
  const hunt = buildLastHunt(
    {
      huntName: "Falcons",
      huntDuration: 90,
      xpGained: BigInt(12_000_000),
      netProfit: BigInt(-300_000),
      createdAt: new Date(now - 60_000),
    },
    now,
  );
  assert.equal(hunt?.xpPerHour, 8_000_000);
  assert.equal(hunt?.profitPerHour, -200_000);
  assert.equal(hunt?.name, "Falcons");
});

test("a hunt without duration or xp has no rates", () => {
  const hunt = buildLastHunt(
    {
      huntName: "x",
      huntDuration: null,
      xpGained: null,
      netProfit: BigInt(10),
      createdAt: new Date(now),
    },
    now,
  );
  assert.equal(hunt?.xpPerHour, null);
  assert.equal(hunt?.profitPerHour, null);
  assert.equal(hunt?.xp, null);
});

test("an old hunt is not the stream's last hunt", () => {
  const entry = {
    huntName: "x",
    huntDuration: 60,
    xpGained: null,
    netProfit: BigInt(0),
    createdAt: new Date(now - LAST_HUNT_MAX_AGE_MS - 1),
  };
  assert.equal(buildLastHunt(entry, now), null);
  assert.equal(buildLastHunt(null, now), null);
});

const after = new Date(now - 10_000);
const toAlert = (t: { at: Date; type: string }) => ({ id: `test-${t.type}` });

test("a test alert fired after the cursor shows once", () => {
  const first = withTestAlert(
    { alerts: [], cursor: after, full: false },
    { at: new Date(now - 5_000), type: "LEVEL_UP" },
    after,
    toAlert,
  );
  assert.deepEqual(first.alerts, [{ id: "test-LEVEL_UP" }]);
  assert.equal(first.cursor.getTime(), now - 5_000);

  const second = withTestAlert(
    { alerts: [], cursor: first.cursor, full: false },
    { at: new Date(now - 5_000), type: "LEVEL_UP" },
    first.cursor,
    toAlert,
  );
  assert.deepEqual(second.alerts, []);
});

test("a test alert waits when the poll was full", () => {
  const result = withTestAlert(
    { alerts: [{ id: "a" }], cursor: after, full: true },
    { at: new Date(now), type: "LEVEL_UP" },
    after,
    toAlert,
  );
  assert.deepEqual(result.alerts, [{ id: "a" }]);
});

test("the cursor never moves back for a test alert", () => {
  const later = new Date(now);
  const result = withTestAlert(
    { alerts: [{ id: "a" }], cursor: later, full: false },
    { at: new Date(now - 5_000), type: "BOSS_DEFEATED" },
    after,
    toAlert,
  );
  assert.equal(result.cursor, later);
  assert.equal(result.alerts.length, 2);
});

test("the old card and banner styles become a RiseCard block", () => {
  const card = parseLook("card", { characterBar: true, goal: true });
  assert.equal(card.style, "glass");
  assert.deepEqual(card.blocks.riseCard, { on: true, size: "m", corner: "bl" });
  assert.equal(card.blocks.characterBar.on, false);
  assert.equal(card.blocks.goal.on, false);

  const banner = parseLook("banner", {});
  assert.deepEqual(banner.blocks.characterBar, {
    on: true,
    size: "m",
    corner: "bl",
    variant: "holo",
  });
  assert.equal(banner.blocks.riseCard.on, false);

  const solid = parseLook("solid", { goal: true });
  assert.equal(solid.style, "solid");
  assert.equal(solid.blocks.goal.on, true);
  assert.equal(parseLook("weird", null).style, "glass");
});

test("old rows have the card off and the classic bar", () => {
  const layout = parseLayout({ characterBar: true });
  assert.equal(layout.riseCard.on, false);
  assert.equal(layout.characterBar.variant, "classic");
});

test("the bar keeps a valid variant and drops the rest", () => {
  assert.equal(
    parseLayout({ characterBar: { on: true, variant: "holo" } }).characterBar
      .variant,
    "holo",
  );
  assert.equal(
    parseLayout({ characterBar: { on: true, variant: "neon" } }).characterBar
      .variant,
    "classic",
  );
});

test("the middle positions are kept", () => {
  const layout = parseLayout({
    goal: { on: true, size: "m", corner: "ur" },
    lastHunt: { on: true, size: "s", corner: "ll" },
  });
  assert.equal(layout.goal.corner, "ur");
  assert.equal(layout.lastHunt.corner, "ll");
});

test("the analytics snapshot lists the blocks on, where and how big", () => {
  const snapshot = overlaySnapshot(
    {
      style: "solid",
      color: "#ff6fae",
      opacity: 70,
      blocks: {
        ...DEFAULT_LAYOUT,
        goal: { on: true, size: "l", corner: "ur" },
        latestAchievement: { on: false, size: "m", corner: "br" },
      },
      alertsEnabled: true,
      alertTypes: ["LEVEL_UP", "ACHIEVEMENT"],
    },
    { companionPaired: true, overlayCount: 2 },
  );
  assert.deepEqual(snapshot.blocks_on, ["characterBar", "goal"]);
  assert.deepEqual(snapshot.block_positions, {
    characterBar: "bl",
    goal: "ur",
  });
  assert.deepEqual(snapshot.block_sizes, { characterBar: "m", goal: "l" });
  assert.equal(snapshot.color_type, "custom");
  assert.equal(snapshot.bar_variant, "classic");
  assert.equal(snapshot.alert_types_count, 2);
  assert.equal(snapshot.overlay_count, 2);
});

test("a dragged block keeps its x/y, clamped to the scene", () => {
  const layout = parseLayout({
    goal: { on: true, size: "m", corner: "tr", x: 300.4, y: 120 },
    lastHunt: { on: true, size: "m", corner: "tl", x: 5000, y: -20 },
    riseCard: { on: true, size: "m", corner: "bl", x: 10 },
    pet: { on: true, size: "m", corner: "bl", x: "a", y: 3 },
  });
  assert.deepEqual([layout.goal.x, layout.goal.y], [300, 120]);
  assert.deepEqual([layout.lastHunt.x, layout.lastHunt.y], [1920, 0]);
  // A half position or a non-number is ignored: the corner applies.
  assert.equal(layout.riseCard.x, undefined);
  assert.equal(layout.pet.y, undefined);
});

test("blocks without a position stay in their corner", () => {
  const layout = parseLayout({ goal: { on: true, corner: "ul" } });
  assert.equal("x" in layout.goal, false);
  assert.equal(layout.goal.corner, "ul");
});

test("clampPosition keeps the whole block on screen", () => {
  assert.deepEqual(
    clampPosition({ x: 1900, y: 1070 }, { width: 400, height: 100 }),
    { x: 1520, y: 980 },
  );
  assert.deepEqual(clampPosition({ x: -5, y: -5 }), { x: 0, y: 0 });
});

test("chat commands accept the bang and the aliases", () => {
  assert.equal(parseChatCommand("!Level"), "level");
  assert.equal(parseChatCommand("goal"), "meta");
  assert.equal(parseChatCommand(" record "), "recorde");
  assert.equal(parseChatCommand("ban"), null);
  assert.equal(parseChatCommand(undefined), null);
});

test("chat replies carry the numbers the message needs", () => {
  const data = {
    name: "Gui",
    level: 1367,
    percentToNext: 23.6,
    goal: { level: 1400, remainingLevels: 33, days: 90 },
    personalRecord: { xp: 88_500_000, date: "2026-11-02T00:00:00.000Z" },
  };
  assert.deepEqual(buildChatReply("level", data), {
    key: "level",
    values: { name: "Gui", level: 1367, percent: "24" },
  });
  assert.deepEqual(buildChatReply("meta", data).values, {
    goal: 1400,
    remaining: 33,
    days: 90,
  });
  assert.equal(
    buildChatReply("meta", { ...data, goal: { ...data.goal, days: null } }).key,
    "metaNoDays",
  );
  assert.equal(buildChatReply("recorde", data).values.date, "2026-11-02");
  assert.equal(
    buildChatReply("recorde", { ...data, personalRecord: null }).key,
    "noRecord",
  );
});

test("chat snippets match each bot's syntax", () => {
  const url = "https://x.test/api/overlay/t/chat?cmd=level";
  assert.equal(chatSnippet("nightbot", url), `$(urlfetch ${url})`);
  assert.equal(chatSnippet("streamelements", url), `\${customapi.${url}}`);
  assert.equal(chatSnippet("streamlabs", url), `$readapi(${url})`);
});
