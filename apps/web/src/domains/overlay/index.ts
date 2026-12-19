/**
 * The streamer overlay's settings, shared by the studio, the API and the OBS
 * scene. Pure: no database, no React.
 */

/** The blocks' background. */
export const OVERLAY_STYLES = ["glass", "solid", "minimal"] as const;
export const COLOR_PRESETS = ["vocation", "brand", "gold", "green"] as const;
export const OVERLAY_BLOCKS = [
  "pet",
  "characterBar",
  "goal",
  "latestAchievement",
  "personalRecord",
  "lastHunt",
  "riseCard",
] as const;
export const BLOCK_SIZES = ["s", "m", "l"] as const;
/**
 * Where a block sits: four slots down each side of the screen (top, upper
 * middle, lower middle, bottom), listed row by row as the picker draws them.
 * The ids kept from the four-corner layout (tl, tr, bl, br) mean the same.
 */
export const CORNERS = [
  "tl",
  "tr",
  "ul",
  "ur",
  "ll",
  "lr",
  "bl",
  "br",
] as const;
/** The character bar is either the classic bar or the holographic RiseCard banner. */
export const BAR_VARIANTS = ["classic", "holo"] as const;

/** How many overlays one account keeps. */
export const MAX_OVERLAYS = 10;
export const MAX_OVERLAY_NAME = 40;
export const DEFAULT_OPACITY = 85;

export type OverlayStyle = (typeof OVERLAY_STYLES)[number];
export type ColorPreset = (typeof COLOR_PRESETS)[number];
/** A preset or a #rrggbb colour picked by the streamer. */
export type OverlayColor = ColorPreset | `#${string}`;
export type OverlayBlock = (typeof OVERLAY_BLOCKS)[number];
export type BlockSize = (typeof BLOCK_SIZES)[number];
export type Corner = (typeof CORNERS)[number];
export type BarVariant = (typeof BAR_VARIANTS)[number];
/**
 * `x` and `y` are set once the streamer dragged the block: the top-left of
 * the block in pixels of the 1920×1080 scene. Without them the block sits in
 * its corner slot, which is how every overlay saved before dragging works.
 */
export type BlockLayout = {
  on: boolean;
  size: BlockSize;
  corner: Corner;
  x?: number;
  y?: number;
};
export type OverlayLayout = Record<OverlayBlock, BlockLayout> & {
  characterBar: BlockLayout & { variant: BarVariant };
};

/** The overlay scene, in pixels. */
export const CANVAS_WIDTH = 1920;
export const CANVAS_HEIGHT = 1080;

/** A block's free position, or undefined while it sits in its corner. */
export function blockPosition(
  block: Pick<BlockLayout, "x" | "y">,
): { x: number; y: number } | undefined {
  return block.x === undefined || block.y === undefined
    ? undefined
    : { x: block.x, y: block.y };
}

/**
 * Keeps a dragged block inside the scene. `size` is the block's rendered
 * width and height; without it only the top-left corner is kept in bounds.
 */
export function clampPosition(
  position: { x: number; y: number },
  size = { width: 0, height: 0 },
): { x: number; y: number } {
  const limit = (value: number, max: number) =>
    Math.round(Math.min(Math.max(value, 0), Math.max(max, 0)));
  return {
    x: limit(position.x, CANVAS_WIDTH - size.width),
    y: limit(position.y, CANVAS_HEIGHT - size.height),
  };
}

const HOME_CORNER: Record<OverlayBlock, Corner> = {
  pet: "bl",
  characterBar: "bl",
  goal: "tr",
  latestAchievement: "br",
  personalRecord: "bl",
  lastHunt: "tl",
  riseCard: "bl",
};

/** What a new overlay starts with. */
export const DEFAULT_LAYOUT: OverlayLayout = {
  pet: { on: false, size: "m", corner: "bl" },
  characterBar: { on: true, size: "m", corner: "bl", variant: "classic" },
  goal: { on: true, size: "m", corner: "tr" },
  latestAchievement: { on: true, size: "m", corner: "br" },
  personalRecord: { on: false, size: "m", corner: "bl" },
  lastHunt: { on: false, size: "m", corner: "tl" },
  riseCard: { on: false, size: "m", corner: "bl" },
};

const SCALE: Record<BlockSize, number> = { s: 0.8, m: 1, l: 1.25 };

export function blockScale(size: BlockSize): number {
  return SCALE[size];
}

const oneOf = <T extends string>(
  values: readonly T[],
  value: unknown,
): T | undefined => values.find((item) => item === value);

/**
 * Reads the stored blocks. Overlays saved before the layout existed hold
 * plain booleans and an unset key meant "character bar on, the rest off",
 * so those keep looking the same.
 */
export function parseLayout(input: unknown): OverlayLayout {
  const source =
    input && typeof input === "object"
      ? (input as Record<string, unknown>)
      : {};
  const layout = Object.fromEntries(
    OVERLAY_BLOCKS.map((block) => {
      const raw = source[block];
      const home = { size: "m" as const, corner: HOME_CORNER[block] };
      if (typeof raw === "boolean") return [block, { ...home, on: raw }];
      if (!raw || typeof raw !== "object") {
        return [block, { ...home, on: block === "characterBar" }];
      }
      const value = raw as Record<string, unknown>;
      const free =
        typeof value.x === "number" &&
        typeof value.y === "number" &&
        Number.isFinite(value.x) &&
        Number.isFinite(value.y)
          ? clampPosition({ x: value.x, y: value.y })
          : undefined;
      return [
        block,
        {
          on: value.on === true,
          size: oneOf(BLOCK_SIZES, value.size) ?? home.size,
          corner: oneOf(CORNERS, value.corner) ?? home.corner,
          ...free,
        },
      ];
    }),
  ) as Record<OverlayBlock, BlockLayout>;
  const bar = source.characterBar;
  const variant =
    bar && typeof bar === "object"
      ? oneOf(BAR_VARIANTS, (bar as Record<string, unknown>).variant)
      : undefined;
  return {
    ...layout,
    characterBar: { ...layout.characterBar, variant: variant ?? "classic" },
  };
}

const HEX = /^#[0-9a-f]{6}$/i;

export function isOverlayColor(value: unknown): value is OverlayColor {
  return (
    typeof value === "string" &&
    (oneOf(COLOR_PRESETS, value) !== undefined || HEX.test(value))
  );
}

/** A stored colour, or the vocation colour when it is unknown. */
export function parseColor(value: unknown): OverlayColor {
  return isOverlayColor(value)
    ? (value.toLowerCase() as OverlayColor)
    : "vocation";
}

/**
 * Reads a stored style and layout together. Card and banner used to be
 * styles that replaced every block; such overlays become the glass style
 * with only the card, or the character bar in its holo variant, on in the
 * bottom-left corner where it used to sit.
 */
export function parseLook(
  style: unknown,
  blocks: unknown,
): { style: OverlayStyle; blocks: OverlayLayout } {
  if (style !== "card" && style !== "banner") {
    return {
      style: oneOf(OVERLAY_STYLES, style) ?? "glass",
      blocks: parseLayout(blocks),
    };
  }
  const off = parseLayout(
    Object.fromEntries(OVERLAY_BLOCKS.map((block) => [block, false])),
  );
  const home = { on: true, size: "m", corner: "bl" } as const;
  return {
    style: "glass",
    blocks:
      style === "card"
        ? { ...off, riseCard: home }
        : { ...off, characterBar: { ...home, variant: "holo" } },
  };
}

export function clampOpacity(value: unknown): number {
  const number = typeof value === "number" ? value : Number.NaN;
  if (!Number.isFinite(number)) return DEFAULT_OPACITY;
  return Math.min(100, Math.max(0, Math.round(number)));
}

export function cleanOverlayName(value: unknown): string {
  const name = typeof value === "string" ? value.trim() : "";
  return name.slice(0, MAX_OVERLAY_NAME) || "Overlay";
}

/** A hunt older than this no longer counts as the stream's last hunt. */
export const LAST_HUNT_MAX_AGE_MS = 12 * 60 * 60 * 1000;

export type HuntEntry = {
  huntName: string;
  /** Minutes, from the Hunt Analyser. */
  huntDuration: number | null;
  xpGained: bigint | null;
  netProfit: bigint;
  createdAt: Date;
};

export type LastHunt = {
  name: string;
  minutes: number | null;
  xp: number | null;
  xpPerHour: number | null;
  profit: number;
  profitPerHour: number | null;
  savedAt: string;
};

/**
 * The latest Hunt Analyser session the companion (or the site) saved, with
 * hourly rates. Null when there is none from the last few hours, so the
 * block does not show yesterday's hunt on today's stream.
 */
export function buildLastHunt(
  entry: HuntEntry | null,
  now: number,
): LastHunt | null {
  if (!entry || now - entry.createdAt.getTime() > LAST_HUNT_MAX_AGE_MS) {
    return null;
  }
  const minutes =
    entry.huntDuration && entry.huntDuration > 0 ? entry.huntDuration : null;
  const xp = entry.xpGained === null ? null : Number(entry.xpGained);
  const profit = Number(entry.netProfit);
  const perHour = (value: number) => Math.round((value / minutes!) * 60);
  return {
    name: entry.huntName,
    minutes,
    xp,
    xpPerHour: minutes && xp !== null ? perHour(xp) : null,
    profit,
    profitPerHour: minutes ? perHour(profit) : null,
    savedAt: entry.createdAt.toISOString(),
  };
}

export type TestAlert = { at: Date; type: string };

/**
 * Adds the studio's test alert to a poll's alerts when it was fired after the
 * overlay's cursor, and moves the cursor past it so it shows once. Skipped
 * when the poll was full: the next poll picks it up.
 */
export function withTestAlert<A extends { id: string }>(
  poll: { alerts: A[]; cursor: Date; full: boolean },
  test: TestAlert | null,
  after: Date,
  toAlert: (test: TestAlert) => A,
): { alerts: A[]; cursor: Date } {
  if (!test || poll.full || test.at <= after) {
    return { alerts: poll.alerts, cursor: poll.cursor };
  }
  return {
    alerts: [...poll.alerts, toAlert(test)],
    cursor: test.at > poll.cursor ? test.at : poll.cursor,
  };
}

/**
 * What an overlay looks like, for product analytics: which blocks are on and
 * where, and the look. No name, character or token.
 */
export function overlaySnapshot(
  overlay: {
    style: OverlayStyle;
    color: OverlayColor;
    opacity: number;
    blocks: OverlayLayout;
    alertsEnabled: boolean;
    alertTypes: readonly string[];
    chatCommands?: boolean;
  },
  context: { companionPaired: boolean; overlayCount: number },
) {
  const on = OVERLAY_BLOCKS.filter((block) => overlay.blocks[block].on);
  const custom = overlay.color.startsWith("#");
  return {
    blocks_on: on,
    block_positions: Object.fromEntries(
      on.map((block) => [block, overlay.blocks[block].corner]),
    ),
    blocks_dragged: on.filter((block) => blockPosition(overlay.blocks[block])),
    block_sizes: Object.fromEntries(
      on.map((block) => [block, overlay.blocks[block].size]),
    ),
    bar_variant: overlay.blocks.characterBar.variant,
    style: overlay.style,
    opacity: overlay.opacity,
    color_type: custom ? ("custom" as const) : ("preset" as const),
    color: overlay.color,
    alerts_enabled: overlay.alertsEnabled,
    alert_types_count: overlay.alertTypes.length,
    chat_commands: overlay.chatCommands === true,
    companion_paired: context.companionPaired,
    overlay_count: context.overlayCount,
  };
}

export const CHAT_COMMANDS = ["level", "meta", "recorde"] as const;
export type ChatCommand = (typeof CHAT_COMMANDS)[number];
export const CHAT_BOTS = ["nightbot", "streamelements", "streamlabs"] as const;
export type ChatBot = (typeof CHAT_BOTS)[number];

const CHAT_ALIASES: Record<string, ChatCommand> = {
  level: "level",
  lvl: "level",
  meta: "meta",
  goal: "meta",
  recorde: "recorde",
  record: "recorde",
};

/** The command a chat bot sent (`!level`, `level`, `Meta`...), if it is one of ours. */
export function parseChatCommand(value: unknown): ChatCommand | null {
  if (typeof value !== "string") return null;
  return CHAT_ALIASES[value.trim().replace(/^!/, "").toLowerCase()] ?? null;
}

export type ChatReply = {
  key: ChatCommand | "metaNoDays" | "noGoal" | "noRecord";
  values: Record<string, string | number>;
};

/**
 * What a chat command answers, as a message key and its values, so the route
 * can phrase it in the streamer's language. Pure: numbers stay plain here and
 * `format` (the route's locale formatter) turns them into text.
 */
export function buildChatReply(
  command: ChatCommand,
  data: {
    name: string;
    level: number;
    percentToNext: number;
    goal: { level: number; remainingLevels: number; days: number | null };
    personalRecord: { xp: number; date: string } | null;
  },
  format: (value: number) => string = String,
): ChatReply {
  if (command === "level") {
    return {
      key: "level",
      values: {
        name: data.name,
        level: data.level,
        percent: format(Math.round(data.percentToNext)),
      },
    };
  }
  if (command === "meta") {
    if (data.goal.remainingLevels <= 0) return { key: "noGoal", values: {} };
    const values = {
      goal: data.goal.level,
      remaining: data.goal.remainingLevels,
    };
    return data.goal.days === null
      ? { key: "metaNoDays", values }
      : { key: "meta", values: { ...values, days: data.goal.days } };
  }
  if (!data.personalRecord) return { key: "noRecord", values: {} };
  return {
    key: "recorde",
    values: {
      xp: format(data.personalRecord.xp),
      date: data.personalRecord.date.slice(0, 10),
    },
  };
}

/** The line a streamer pastes into their chat bot to wire one command. */
export function chatSnippet(bot: ChatBot, url: string): string {
  if (bot === "nightbot") return `$(urlfetch ${url})`;
  if (bot === "streamelements") return `\${customapi.${url}}`;
  return `$readapi(${url})`;
}
