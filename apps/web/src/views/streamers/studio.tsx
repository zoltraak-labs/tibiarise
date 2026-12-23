"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ProfileFrame,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  Switch,
  VocationAvatar,
} from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertCard } from "@/components/overlay/alert-layer";
import type { LiveAlert } from "@/components/overlay/alert-queue";
import { GameScene } from "@/components/overlay/game-scene";
import {
  OVERLAY_HEIGHT,
  OVERLAY_WIDTH,
  type OverlayData,
  OverlayScene,
  overlayAccent,
} from "@/components/overlay/overlay-scene";
import { StreamKit } from "@/components/rise-card/stream-kit";
import { CHARACTER_EVENT_TYPES } from "@/domains/companion/accept-events";
import {
  BAR_VARIANTS,
  BLOCK_SIZES,
  blockPosition,
  CHAT_BOTS,
  CHAT_COMMANDS,
  type ChatBot,
  COLOR_PRESETS,
  CORNERS,
  type Corner,
  chatSnippet,
  DEFAULT_LAYOUT,
  DEFAULT_OPACITY,
  isOverlayColor,
  type LastHunt,
  MAX_OVERLAY_NAME,
  MAX_OVERLAYS,
  OVERLAY_BLOCKS,
  type OverlayColor,
  type OverlayLayout,
  type OverlayStyle,
  overlaySnapshot,
} from "@/domains/overlay";
import type { RiseCardData } from "@/domains/rise-card";
import { Link } from "@/i18n/routing";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import type { AccountCharacter } from "@/models/account-character.model";
import type { OverlayPayload } from "@/services/overlay/overlay-data";

type EventType = (typeof CHARACTER_EVENT_TYPES)[number];

type Overlay = {
  id: string;
  name: string;
  token: string;
  characterId: string;
  style: OverlayStyle;
  color: OverlayColor;
  opacity: number;
  blocks: OverlayLayout;
  alertsEnabled: boolean;
  alertTypes: EventType[];
  /** The chat-command link (!level, !meta, !recorde) answers while on. */
  chatCommands: boolean;
  /** Last time OBS loaded this overlay, ISO. */
  lastSeenAt: string | null;
};

type Draft = Omit<Overlay, "id" | "token" | "lastSeenAt">;

type Preview = OverlayPayload & {
  card?: RiseCardData;
  lastHunt: LastHunt | null;
};

const TABS = ["overlay", "alerts", "kit"] as const;
type Tab = (typeof TABS)[number];
const SURFACES = ["glass", "solid", "minimal"] as const;
const SCENES = ["game", "plain"] as const;
const DEFAULT_ALERTS: EventType[] = [
  "LEVEL_UP",
  "ACHIEVEMENT",
  "BOSS_DEFEATED",
  "BESTIARY_COMPLETED",
];

const CARD = "rounded-[32px] bg-paper-2 shadow-[var(--shadow)]";
const TWITCH =
  "bg-[#F3E8FF] text-[#7E2FA3] dark:bg-[#2A1A3A] dark:text-[#D2AEFF]";
const PRIMARY =
  "h-11 rounded-full bg-brand px-5 text-[14px] font-semibold text-[#0D0E10] disabled:opacity-50 cursor-pointer";
const SECONDARY =
  "h-11 rounded-full bg-paper-3 px-4 text-[13px] text-ink cursor-pointer hover:bg-paper-4 disabled:opacity-50";
const LABEL = "mb-2 text-[13px] text-ink-3";

/** Dark stripes, for checking the blocks without the game behind them. */
const PLAIN_SCENE =
  "repeating-linear-gradient(135deg, #1A1C20 0 12px, #17191C 12px 24px)";

function newDraft(characterId: string): Draft {
  return {
    name: "Overlay",
    characterId,
    style: "glass",
    color: "vocation",
    opacity: DEFAULT_OPACITY,
    blocks: DEFAULT_LAYOUT,
    alertsEnabled: true,
    alertTypes: DEFAULT_ALERTS,
    chatCommands: false,
  };
}

const toDraft = ({
  id: _id,
  token: _token,
  lastSeenAt: _lastSeenAt,
  ...draft
}: Overlay): Draft => draft;

/** OBS reloads the data every 5 minutes, so a recent mark means it is open now. */
const ON_AIR_MS = 15 * 60 * 1000;

function useObsStatus(lastSeenAt: string | null | undefined) {
  const t = useTranslations("Dashboard.Overlay");
  const locale = useLocale();
  if (!lastSeenAt) return { live: false, text: t("obsNever") };
  const ago = Date.now() - Date.parse(lastSeenAt);
  if (ago < ON_AIR_MS) return { live: true, text: t("obsLive") };
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const hours = Math.round(ago / 3_600_000);
  const time =
    hours < 24
      ? rtf.format(-hours, "hour")
      : rtf.format(-Math.round(hours / 24), "day");
  return { live: false, text: t("obsSeen", { time }) };
}

/** Scales the fixed 1920×1080 scene to the width of its 16:9 frame. */
function ScaledScene({
  game,
  children,
}: {
  game: boolean;
  children: (scale: number) => React.ReactNode;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.3);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) =>
      setScale(entry.contentRect.width / OVERLAY_WIDTH),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={frame}
      className="relative aspect-video overflow-hidden rounded-[20px]"
      style={{ background: PLAIN_SCENE }}
    >
      {game && <GameScene />}
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{
          width: OVERLAY_WIDTH,
          height: OVERLAY_HEIGHT,
          transform: `scale(${scale})`,
        }}
      >
        {children(scale)}
      </div>
    </div>
  );
}

/** A row of pill buttons; one is pressed. */
function Segmented<T extends string>({
  label,
  values,
  value,
  onChange,
  text,
  size = "md",
}: {
  label: string;
  values: readonly T[];
  value: T;
  onChange: (value: T) => void;
  text: (value: T) => string;
  size?: "sm" | "md";
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex gap-0.5 rounded-full bg-paper-3 p-1"
    >
      {values.map((item) => (
        <button
          key={item}
          type="button"
          aria-pressed={value === item}
          onClick={() => onChange(item)}
          className={cn(
            "flex-1 cursor-pointer rounded-full transition-colors",
            size === "sm" ? "h-8 px-2.5 text-[12px]" : "h-[34px] text-[13px]",
            value === item
              ? "bg-paper-2 font-medium text-ink"
              : "text-ink-3 hover:text-ink",
          )}
        >
          {text(item)}
        </button>
      ))}
    </div>
  );
}

/** Eight buttons laid out like the screen, four down each side; the pressed one is the block's spot. */
function CornerPicker({
  label,
  value,
  onChange,
  text,
}: {
  label: string;
  /** Null while the block was dragged to a free position. */
  value: Corner | null;
  onChange: (corner: Corner) => void;
  text: (corner: Corner) => string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="grid h-[68px] w-[88px] grid-cols-2 grid-rows-4 gap-0.5 rounded-[10px] bg-paper-3 p-1"
    >
      {CORNERS.map((corner) => (
        <button
          key={corner}
          type="button"
          aria-label={text(corner)}
          aria-pressed={value === corner}
          onClick={() => onChange(corner)}
          className={cn(
            "flex cursor-pointer items-center rounded-[5px] px-1 transition-colors",
            corner.endsWith("l") ? "justify-start" : "justify-end",
            value === corner ? "bg-brand/25" : "hover:bg-paper-4",
          )}
        >
          <span
            className={cn(
              "block h-1.5 w-2.5 rounded-[2px]",
              value === corner ? "bg-brand" : "bg-ink-3/50",
            )}
          />
        </button>
      ))}
    </div>
  );
}

/**
 * The streaming studio: the streamer's overlays (one per scene or
 * character), each with its blocks, look, live alerts and OBS link, plus the
 * stream kit images.
 */
export function StreamersStudioView({
  characters,
}: {
  characters: AccountCharacter[];
}) {
  const t = useTranslations("Dashboard.Overlay");
  const tOverlay = useTranslations("Overlay");
  const tTypes = useTranslations("CompanionEvents.types");
  const locale = useLocale();
  const firstCharacter = characters[0]?.id ?? "";

  const [tab, setTab] = useState<Tab>("overlay");
  const [overlays, setOverlays] = useState<Overlay[] | null>(null);
  // null: a new overlay that is not saved yet.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(() => newDraft(firstCharacter));
  const [saving, setSaving] = useState(false);
  const [scene, setScene] = useState<(typeof SCENES)[number]>("game");
  const [testType, setTestType] = useState<EventType>("LEVEL_UP");
  const [testAlert, setTestAlert] = useState<LiveAlert | null>(null);
  const [hexInput, setHexInput] = useState("");
  const [bot, setBot] = useState<ChatBot>("nightbot");

  useEffect(() => {
    fetch("/api/overlay")
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { overlays: Overlay[] } | null) => {
        const list = body?.overlays ?? [];
        setOverlays(list);
        if (list[0]) {
          setSelectedId(list[0].id);
          setDraft(toDraft(list[0]));
        }
      })
      .catch(() => setOverlays([]));
  }, []);

  const selected = overlays?.find((item) => item.id === selectedId) ?? null;
  const dirty = selected
    ? JSON.stringify(toDraft(selected)) !== JSON.stringify(draft)
    : true;

  const { data: devices } = useQuery({
    queryKey: ["companion-devices"],
    queryFn: async (): Promise<{ lastSeenAt: string | null }[]> => {
      const response = await fetch("/api/companion/devices");
      if (!response.ok) return [];
      return ((await response.json()) as { devices: [] }).devices;
    },
  });
  const companionPaired = (devices?.length ?? 0) > 0;

  const character = characters.find((item) => item.id === draft.characterId);
  const { data: preview } = useQuery({
    queryKey: ["overlay-preview", draft.characterId],
    enabled: Boolean(draft.characterId),
    staleTime: 60 * 1000,
    queryFn: async (): Promise<Preview | null> => {
      const response = await fetch(
        `/api/overlay/preview?characterId=${encodeURIComponent(draft.characterId)}`,
      );
      return response.ok ? ((await response.json()) as Preview) : null;
    },
  });

  // The test alert leaves the preview after the same time it stays on stream.
  useEffect(() => {
    if (!testAlert) return;
    const timer = setTimeout(() => setTestAlert(null), 6000);
    return () => clearTimeout(timer);
  }, [testAlert]);

  const update = (patch: Partial<Draft>) =>
    setDraft((current) => ({ ...current, ...patch }));
  const updateBlock = (
    block: (typeof OVERLAY_BLOCKS)[number],
    patch: Partial<OverlayLayout[typeof block]>,
  ) =>
    setDraft((current) => ({
      ...current,
      blocks: {
        ...current.blocks,
        [block]: { ...current.blocks[block], ...patch },
      },
    }));

  const select = (overlay: Overlay | null) => {
    if (dirty && selected && !window.confirm(t("discardConfirm"))) return;
    setSelectedId(overlay?.id ?? null);
    setDraft(overlay ? toDraft(overlay) : newDraft(firstCharacter));
    setTestAlert(null);
  };

  const save = async () => {
    setSaving(true);
    try {
      const response = await fetch("/api/overlay", {
        method: selected ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(selected ? { ...draft, id: selected.id } : draft),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        toast.error(t(body?.error === "limit" ? "limitError" : "saveError"));
        return;
      }
      const { overlay } = (await response.json()) as { overlay: Overlay };
      setOverlays((current) =>
        selected
          ? (current ?? []).map((item) =>
              item.id === overlay.id ? overlay : item,
            )
          : [...(current ?? []), overlay],
      );
      setSelectedId(overlay.id);
      setDraft(toDraft(overlay));
      toast.success(t(selected ? "saved" : "linkCreated"));
      track(
        selected ? "overlay_saved" : "overlay_created",
        overlaySnapshot(overlay, {
          companionPaired,
          overlayCount: (overlays?.length ?? 0) + (selected ? 0 : 1),
        }),
      );
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (
      !selected ||
      !window.confirm(t("deleteConfirm", { name: selected.name }))
    )
      return;
    const response = await fetch(
      `/api/overlay?id=${encodeURIComponent(selected.id)}`,
      { method: "DELETE" },
    );
    if (!response.ok) {
      toast.error(t("saveError"));
      return;
    }
    const rest = (overlays ?? []).filter((item) => item.id !== selected.id);
    setOverlays(rest);
    setSelectedId(rest[0]?.id ?? null);
    setDraft(rest[0] ? toDraft(rest[0]) : newDraft(firstCharacter));
    toast.success(t("deleted"));
    track("overlay_deleted", { overlay_count: rest.length });
  };

  const regenerate = async () => {
    if (!selected) return;
    const response = await fetch("/api/overlay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "regenerate", id: selected.id }),
    });
    if (response.ok) {
      const { token } = (await response.json()) as { token: string };
      setOverlays((current) =>
        (current ?? []).map((item) =>
          item.id === selected.id ? { ...item, token } : item,
        ),
      );
      toast.success(t("regenerated"));
      track("overlay_link_regenerated");
    }
  };

  const fireTest = async () => {
    track("overlay_test_alert_fired", {
      type: testType,
      companion_paired: companionPaired,
      saved: Boolean(selected),
    });
    setTestAlert({
      id: `preview-${Date.now()}`,
      type: testType,
      name: null,
      occurredAt: new Date().toISOString(),
    });
    if (!selected) {
      toast.message(t("alerts.testPreviewOnly"));
      return;
    }
    const response = await fetch("/api/overlay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "testAlert",
        id: selected.id,
        type: testType,
      }),
    });
    toast[response.ok ? "success" : "error"](
      t(response.ok ? "alerts.testSent" : "saveError"),
    );
  };

  // Read after mount so the server and first client render agree.
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const linkBase = character
    ? `${origin}/${locale}/overlay/${encodeURIComponent(character.name)}/`
    : null;
  const link = selected && linkBase ? `${linkBase}${selected.token}` : null;
  const shownLink = linkBase
    ? `${linkBase.replace(/^https?:\/\//, "")}${selected?.token ?? t("linkPlaceholder")}`
    : "";

  const obsStatus = useObsStatus(selected?.lastSeenAt);

  const sceneData: OverlayData | null = useMemo(
    () =>
      preview
        ? {
            ...preview,
            style: draft.style,
            color: draft.color,
            opacity: draft.opacity,
            blocks: draft.blocks,
          }
        : null,
    [preview, draft],
  );

  const vocationName = character?.vocation ?? "";
  const surface = draft.style;
  const customColor = draft.color.startsWith("#") ? draft.color : null;

  useEffect(() => {
    setHexInput(customColor ?? "");
  }, [customColor]);

  if (characters.length === 0) {
    return (
      <div className="mx-auto w-full max-w-[1200px] px-4 pb-16 pt-10 sm:px-8">
        <div className={cn(CARD, "p-8")}>
          <h1 className="font-display text-[32px] font-semibold text-ink">
            {t("title")}
          </h1>
          <p className="mt-2 max-w-[520px] text-ink-3">{t("noCharacters")}</p>
          <Link
            href="/dashboard"
            className={cn(PRIMARY, "mt-5 inline-flex items-center")}
          >
            {t("verifyCharacter")}
          </Link>
        </div>
      </div>
    );
  }

  const configPanel = (
    <section
      aria-labelledby="overlay-config"
      className={cn(CARD, "flex min-w-0 flex-[1_1_380px] flex-col gap-5 p-6")}
    >
      <h2 id="overlay-config" className="sr-only">
        {t("config")}
      </h2>

      <label className="block">
        <span className={cn(LABEL, "block")}>{t("name")}</span>
        <input
          value={draft.name}
          maxLength={MAX_OVERLAY_NAME}
          onChange={(event) => update({ name: event.target.value })}
          placeholder={t("namePlaceholder")}
          className="h-11 w-full rounded-full bg-paper-3 px-4 text-[14px] text-ink outline-none focus-visible:outline-2 focus-visible:outline-brand"
        />
      </label>

      <div>
        <div className={LABEL} id="overlay-character">
          {t("character")}
        </div>
        <Select
          value={draft.characterId}
          onValueChange={(characterId) => update({ characterId })}
        >
          <SelectTrigger
            aria-labelledby="overlay-character"
            className="h-auto w-full gap-3 rounded-[20px] border-0 bg-paper-3 py-2.5 pl-2.5 pr-3.5 text-left text-ink"
          >
            {character && (
              <>
                <ProfileFrame tier={preview?.frameTier ?? "none"} size={44}>
                  <VocationAvatar
                    vocation={character.vocation}
                    name={character.name}
                    photoUrl={character.photoUrl}
                    size="fill"
                  />
                </ProfileFrame>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">
                    {character.name}
                  </span>
                  <span className="block text-[12px] text-ink-3">
                    {t("characterMeta", {
                      vocation: vocationName || "—",
                      level: character.level,
                    })}
                  </span>
                </span>
              </>
            )}
          </SelectTrigger>
          <SelectContent>
            {characters.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <div className="mb-1 text-[13px] text-ink-3">{t("blocks")}</div>
        {OVERLAY_BLOCKS.map((block) => {
          const value = draft.blocks[block];
          return (
            <div
              key={block}
              className="border-b border-border py-3 last:border-b-0"
            >
              <label
                htmlFor={`overlay-${block}`}
                className="flex cursor-pointer items-center justify-between gap-3"
              >
                <span>
                  <span className="block font-medium text-ink">
                    {t(`blockLabels.${block}`)}
                  </span>
                  <span className="block text-[12px] text-ink-3">
                    {t(`blockDescs.${block}`)}
                  </span>
                </span>
                <Switch
                  id={`overlay-${block}`}
                  checked={value.on}
                  onCheckedChange={(on) => updateBlock(block, { on })}
                />
              </label>
              {value.on && block === "characterBar" && (
                <div className="mt-3">
                  <div className="mb-1 text-[12px] text-ink-3">
                    {t("barVariant")}
                  </div>
                  <Segmented
                    size="sm"
                    label={t("barVariant")}
                    values={BAR_VARIANTS}
                    value={draft.blocks.characterBar.variant}
                    onChange={(variant) =>
                      setDraft((current) => ({
                        ...current,
                        blocks: {
                          ...current.blocks,
                          characterBar: {
                            ...current.blocks.characterBar,
                            variant,
                          },
                        },
                      }))
                    }
                    text={(variant) => t(`barVariants.${variant}`)}
                  />
                </div>
              )}
              {value.on && (
                <div className="mt-3 flex items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 text-[12px] text-ink-3">
                      {t("size")}
                    </div>
                    <Segmented
                      size="sm"
                      label={t("sizeOf", {
                        block: t(`blockLabels.${block}`),
                      })}
                      values={BLOCK_SIZES}
                      value={value.size}
                      onChange={(size) => updateBlock(block, { size })}
                      text={(size) => t(`sizes.${size}`)}
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2 text-[12px] text-ink-3">
                      {t("corner")}
                    </div>
                    <CornerPicker
                      label={t("cornerOf", {
                        block: t(`blockLabels.${block}`),
                      })}
                      value={blockPosition(value) ? null : value.corner}
                      onChange={(corner) =>
                        updateBlock(block, {
                          corner,
                          x: undefined,
                          y: undefined,
                        })
                      }
                      text={(corner) => t(`corners.${corner}`)}
                    />
                    {blockPosition(value) && (
                      <button
                        type="button"
                        onClick={() =>
                          updateBlock(block, {
                            x: undefined,
                            y: undefined,
                          })
                        }
                        className="mt-1 cursor-pointer text-[12px] text-brand hover:underline"
                      >
                        {t("backToCorner")}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <label
        htmlFor="overlay-chat-commands"
        className="flex cursor-pointer items-center justify-between gap-3"
      >
        <span>
          <span className="block font-medium text-ink">{t("chat.label")}</span>
          <span className="block text-[12px] text-ink-3">{t("chat.desc")}</span>
        </span>
        <Switch
          id="overlay-chat-commands"
          checked={draft.chatCommands}
          onCheckedChange={(chatCommands) => update({ chatCommands })}
        />
      </label>

      <div>
        <div className={LABEL}>{t("surfaceLabel")}</div>
        <Segmented
          label={t("surfaceLabel")}
          values={SURFACES}
          value={surface}
          onChange={(style) => update({ style })}
          text={(value) => t(`surfaces.${value}`)}
        />
        <p className="mt-2 text-[12px] text-ink-3">
          {t(`surfaceHints.${surface}`)}
        </p>
        {surface !== "minimal" && (
          <label className="mt-3 flex items-center gap-3">
            <span className="w-20 shrink-0 text-[12px] text-ink-3">
              {t("opacity")}
            </span>
            <input
              type="range"
              min={20}
              max={100}
              step={5}
              value={draft.opacity}
              onChange={(event) =>
                update({ opacity: Number(event.target.value) })
              }
              className="h-11 flex-1 accent-[var(--brand)]"
            />
            <span className="w-10 text-right font-mono text-[12px] text-ink-3">
              {draft.opacity}%
            </span>
          </label>
        )}
      </div>

      <div>
        <div className={LABEL}>{t("color")}</div>
        <div className="flex flex-wrap items-center gap-2.5">
          {COLOR_PRESETS.map((value) => (
            <button
              key={value}
              type="button"
              aria-label={t(`colors.${value}`)}
              aria-pressed={draft.color === value}
              onClick={() => update({ color: value })}
              className={cn(
                "size-11 cursor-pointer rounded-full border-[3px]",
                draft.color === value ? "border-ink" : "border-transparent",
              )}
              style={{ background: overlayAccent(value, vocationName) }}
            />
          ))}
          <label
            className={cn(
              "relative size-11 cursor-pointer overflow-hidden rounded-full border-[3px]",
              customColor ? "border-ink" : "border-transparent",
            )}
            style={{
              background:
                customColor ??
                "conic-gradient(#ff5f6d, #ffc371, #f6d365, #3ccb7f, #4fc3f7, #8c8dff, #d36bff, #ff5f6d)",
            }}
          >
            <span className="sr-only">{t("customColor")}</span>
            <input
              type="color"
              value={customColor ?? "#8c8dff"}
              onChange={(event) =>
                update({ color: event.target.value as OverlayColor })
              }
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
          <input
            aria-label={t("hex")}
            value={hexInput}
            placeholder="#8C8DFF"
            maxLength={7}
            onChange={(event) => {
              const value = event.target.value.trim();
              setHexInput(value);
              const hex = value.startsWith("#") ? value : `#${value}`;
              if (isOverlayColor(hex)) {
                update({ color: hex.toLowerCase() as OverlayColor });
              }
            }}
            className="h-11 w-[104px] rounded-full bg-paper-3 px-4 font-mono text-[13px] uppercase text-ink outline-none focus-visible:outline-2 focus-visible:outline-brand"
          />
        </div>
        <div className="mt-1.5 text-[12px] text-ink-3">
          {customColor
            ? t("colorCustomHint", { hex: customColor.toUpperCase() })
            : draft.color === "vocation"
              ? t("colorVocationHint", { vocation: vocationName || "—" })
              : t(`colors.${draft.color}`)}
        </div>
      </div>
    </section>
  );

  const alertsPanel = (
    <section
      aria-labelledby="overlay-alerts"
      className={cn(CARD, "flex min-w-0 flex-[1_1_380px] flex-col gap-4 p-6")}
    >
      <div>
        <h2 id="overlay-alerts" className="text-[15px] font-semibold text-ink">
          {t("alerts.title")}
        </h2>
        <p className="mt-0.5 text-[13px] text-ink-3">{t("alerts.intro")}</p>
      </div>

      <div
        className={cn(
          "flex items-center gap-3 rounded-[20px] px-4 py-3",
          companionPaired ? "bg-[#3CCB7F]/12" : "bg-paper-3",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "size-2.5 shrink-0 rounded-full",
            companionPaired ? "bg-[#3CCB7F]" : "bg-ink-3/50",
          )}
        />
        <span className="min-w-0 flex-1 text-[13px] text-ink">
          {companionPaired ? t("alerts.paired") : t("alerts.notPaired")}
        </span>
        <Link
          href={companionPaired ? "/dashboard/companion" : "/companion"}
          className="shrink-0 text-[13px] font-medium text-brand hover:underline"
        >
          {companionPaired ? t("alerts.manage") : t("alerts.download")}
        </Link>
      </div>

      <label
        htmlFor="alerts-enabled"
        className="flex cursor-pointer items-center justify-between gap-3 border-b border-border py-3"
      >
        <span className="font-medium text-ink">{t("alerts.enabled")}</span>
        <Switch
          id="alerts-enabled"
          checked={draft.alertsEnabled}
          onCheckedChange={(alertsEnabled) => update({ alertsEnabled })}
        />
      </label>
      <div
        className={cn(
          "-mt-4 grid grid-cols-1 sm:grid-cols-2 sm:gap-x-6",
          !draft.alertsEnabled && "opacity-50",
        )}
        aria-disabled={!draft.alertsEnabled}
      >
        {CHARACTER_EVENT_TYPES.map((type) => (
          <label
            key={type}
            htmlFor={`alert-${type}`}
            className="flex cursor-pointer items-center justify-between gap-3 border-b border-border py-3"
          >
            <span className="text-[14px] text-ink">{tTypes(type)}</span>
            <Switch
              id={`alert-${type}`}
              disabled={!draft.alertsEnabled}
              checked={draft.alertTypes.includes(type)}
              onCheckedChange={(on) =>
                update({
                  alertTypes: on
                    ? [...draft.alertTypes, type]
                    : draft.alertTypes.filter((value) => value !== type),
                })
              }
            />
          </label>
        ))}
      </div>

      <div className="rounded-[20px] bg-paper-3 p-4">
        <div className="text-[14px] font-medium text-ink">
          {t("alerts.testTitle")}
        </div>
        <p className="mt-0.5 text-[12px] text-ink-3">{t("alerts.testHint")}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Select
            value={testType}
            onValueChange={(value) => setTestType(value as EventType)}
          >
            <SelectTrigger
              aria-label={t("alerts.testType")}
              className="h-11 min-w-[200px] flex-1 rounded-full border-0 bg-paper-2 px-4 text-ink"
            >
              {tTypes(testType)}
            </SelectTrigger>
            <SelectContent>
              {CHARACTER_EVENT_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {tTypes(type)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <button
            type="button"
            onClick={() => void fireTest()}
            className={PRIMARY}
          >
            {t("alerts.test")}
          </button>
        </div>
      </div>
    </section>
  );

  const previewPanel = (
    <section
      aria-labelledby="overlay-preview"
      className={cn(CARD, "p-2 lg:p-5")}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-2 lg:pb-3">
        <h2 id="overlay-preview" className="text-[15px] font-semibold text-ink">
          {t("previewTitle")}
        </h2>
        {tab === "overlay" && (
          <span className="text-[12px] text-ink-3">{t("dragHint")}</span>
        )}
        <div className="w-[180px]">
          <Segmented
            size="sm"
            label={t("sceneLabel")}
            values={SCENES}
            value={scene}
            onChange={setScene}
            text={(value) => t(`scenes.${value}`)}
          />
        </div>
      </div>
      <div role="img" aria-label={t("previewAria")}>
        <ScaledScene game={scene === "game"}>
          {(scale) => (
            <>
              {!sceneData && (
                <span
                  className="absolute inset-0 flex items-center justify-center text-center text-white"
                  style={{
                    fontSize: 40,
                    padding: "0 240px",
                    textShadow: "0 2px 12px #000",
                  }}
                >
                  {tOverlay("previewEmpty")}
                </span>
              )}
              {sceneData && (
                <OverlayScene
                  data={sceneData}
                  preview
                  editor={
                    tab === "overlay"
                      ? {
                          scale,
                          label: (block) =>
                            t("dragBlock", {
                              block: t(`blockLabels.${block}`),
                            }),
                          onMove: (block, { x, y }) =>
                            updateBlock(block, { x, y }),
                        }
                      : undefined
                  }
                />
              )}
              {testAlert && <AlertCard alert={testAlert} />}
            </>
          )}
        </ScaledScene>
      </div>
    </section>
  );

  const obsPanel = (
    <section
      aria-labelledby="overlay-obs"
      className={cn(CARD, "flex flex-col gap-3.5 p-6")}
    >
      <h2 id="overlay-obs" className="text-[15px] font-semibold text-ink">
        {t("obsTitle")}
      </h2>
      <div className="flex items-center gap-2 rounded-full bg-paper-3 py-1.5 pl-[18px] pr-1.5">
        <code className="min-w-0 flex-1 truncate font-mono text-[13px] text-ink-3">
          {shownLink}
        </code>
        {link ? (
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(link);
              toast.success(t("copied"));
              track("overlay_link_copied", {
                overlay_count: overlays?.length ?? 0,
              });
            }}
            className="h-11 cursor-pointer rounded-full bg-brand px-4 text-[13px] font-semibold text-[#0D0E10]"
          >
            {t("copy")}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving}
            className="h-11 cursor-pointer rounded-full bg-brand px-4 text-[13px] font-semibold text-[#0D0E10] disabled:opacity-50"
          >
            {t("generateLink")}
          </button>
        )}
      </div>
      {selected && (
        <p className="flex items-center gap-2 text-[13px] text-ink-3">
          <span
            aria-hidden="true"
            className={cn(
              "size-2 rounded-full",
              obsStatus.live ? "bg-[#3CCB7F]" : "bg-ink-3/50",
            )}
          />
          {obsStatus.text}
        </p>
      )}
      {!selected && (
        <p className="text-[13px] text-ink-3">{t("generateHint")}</p>
      )}
      <ol className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {(
          ["step1", "step2", companionPaired ? "step3Live" : "step3"] as const
        ).map((step, i) => (
          <li
            key={step}
            className="rounded-[18px] bg-paper-3 px-3.5 py-3 text-[13px] text-ink"
          >
            <span className="mb-0.5 block font-semibold">{i + 1}</span>
            {t(step)}
          </li>
        ))}
      </ol>
      {draft.chatCommands && (
        <div className="rounded-[20px] bg-paper-3 p-4">
          <div className="text-[14px] font-medium text-ink">
            {t("chat.title")}
          </div>
          <p className="mt-0.5 text-[12px] text-ink-3">{t("chat.intro")}</p>
          {selected?.chatCommands && selected.token ? (
            <>
              <div className="mt-3 w-[260px] max-w-full">
                <Segmented
                  size="sm"
                  label={t("chat.botLabel")}
                  values={CHAT_BOTS}
                  value={bot}
                  onChange={setBot}
                  text={(value) => t(`chat.bots.${value}`)}
                />
              </div>
              <ul className="mt-3 flex flex-col gap-2">
                {CHAT_COMMANDS.map((command) => {
                  const snippet = chatSnippet(
                    bot,
                    `${origin}/api/overlay/${selected.token}/chat?cmd=${command}&lang=${locale}`,
                  );
                  return (
                    <li
                      key={command}
                      className="flex items-center gap-2 rounded-full bg-paper-2 py-1 pl-4 pr-1"
                    >
                      <span className="shrink-0 text-[13px] font-semibold text-ink">
                        !{command}
                      </span>
                      <code className="min-w-0 flex-1 truncate text-[12px] text-ink-3">
                        {snippet}
                      </code>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(snippet);
                          toast.success(t("copied"));
                          track("overlay_chat_snippet_copied", {
                            bot,
                            command,
                          });
                        }}
                        className="h-9 cursor-pointer rounded-full bg-brand px-3 text-[12px] font-semibold text-[#0D0E10]"
                      >
                        {t("chat.copy")}
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 text-[12px] text-ink-3">{t("chat.note")}</p>
            </>
          ) : (
            <p className="mt-2 text-[13px] text-ink-3">{t("chat.saveFirst")}</p>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12px] text-ink-3">{t("warning")}</p>
        {selected && (
          <button type="button" onClick={regenerate} className={SECONDARY}>
            {t("regenerate")}
          </button>
        )}
      </div>
    </section>
  );

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-4 pb-28 pt-6 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <span className={cn("rounded-full px-2.5 py-1 text-[13px]", TWITCH)}>
            {t("forStreamers")}
          </span>
          <h1
            className="mt-2 font-display text-[clamp(34px,6vw,48px)] font-semibold leading-[1.05] tracking-[-0.025em] text-ink"
            style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
          >
            {t("title")}
          </h1>
          <p className="mt-1 max-w-[560px] text-ink-3">{t("intro")}</p>
        </div>
        <Link
          href="/streamers"
          className="text-[13px] text-ink-3 underline-offset-4 hover:text-ink hover:underline"
        >
          {t("howItWorks")}
        </Link>
      </div>

      <nav
        aria-label={t("tabsLabel")}
        className="flex w-max max-w-full gap-0.5 overflow-x-auto rounded-full bg-paper-2 p-1 shadow-[var(--shadow)]"
      >
        {TABS.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={tab === value}
            onClick={() => {
              setTab(value);
              track("studio_tab_changed", { tab: value });
            }}
            className={cn(
              "h-11 cursor-pointer whitespace-nowrap rounded-full px-4 text-[14px] transition-colors sm:h-9",
              tab === value
                ? "bg-paper-3 text-ink"
                : "text-ink-3 hover:text-ink",
            )}
          >
            {t(`tabs.${value}`)}
          </button>
        ))}
      </nav>

      {tab !== "kit" && (
        <div className="flex flex-wrap items-center gap-2">
          {(overlays ?? []).map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={item.id === selectedId}
              onClick={() => item.id !== selectedId && select(item)}
              className={cn(
                "h-10 max-w-[220px] cursor-pointer truncate rounded-full px-4 text-[13px] transition-colors",
                item.id === selectedId
                  ? "bg-ink text-paper"
                  : "bg-paper-2 text-ink-2 shadow-[var(--shadow)] hover:text-ink",
              )}
            >
              {item.name}
            </button>
          ))}
          {!selected && overlays && (
            <span className="h-10 rounded-full bg-ink px-4 text-[13px] leading-10 text-paper">
              {draft.name || t("namePlaceholder")} · {t("unsaved")}
            </span>
          )}
          {selected && (overlays?.length ?? 0) < MAX_OVERLAYS && (
            <button
              type="button"
              onClick={() => select(null)}
              className="h-10 cursor-pointer rounded-full border border-dashed border-border px-4 text-[13px] text-ink-3 hover:text-ink"
            >
              + {t("newOverlay")}
            </button>
          )}
        </div>
      )}

      {tab === "kit" ? (
        character && <StreamKit name={character.name} />
      ) : (
        // One column on small screens, with the preview stuck to the top so
        // every change is seen as it is made. Two columns from lg.
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
          <div className="sticky top-[72px] z-20 lg:col-start-2 lg:row-start-1 lg:top-20">
            {previewPanel}
          </div>
          <div className="flex min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1">
            {tab === "overlay" ? configPanel : alertsPanel}
          </div>
          {tab === "overlay" && (
            <div className="min-w-0 lg:col-start-2 lg:row-start-2">
              {obsPanel}
            </div>
          )}
        </div>
      )}

      {tab !== "kit" && (
        <div className="fixed inset-x-0 bottom-20 z-40 flex justify-center px-4 md:bottom-6">
          <div className="flex items-center gap-3 rounded-full bg-paper-2 py-1.5 pl-5 pr-1.5 shadow-[var(--shadow-lg)]">
            <span className="text-[13px] text-ink-3">
              {dirty ? t("unsavedChanges") : t("allSaved")}
            </span>
            {selected && (
              <button
                type="button"
                onClick={() => void remove()}
                className="h-11 cursor-pointer rounded-full px-3 text-[13px] text-ink-3 hover:text-[#FF8A7A]"
              >
                {t("delete")}
              </button>
            )}
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving || !dirty || !draft.characterId}
              className={PRIMARY}
            >
              {selected ? t("save") : t("create")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
