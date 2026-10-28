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
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { Character } from "@/components/dashboard/character-grid";
import {
  OVERLAY_HEIGHT,
  OVERLAY_WIDTH,
  type OverlayData,
  OverlayScene,
  overlayAccent,
} from "@/components/overlay/overlay-scene";
import { StreamKit } from "@/components/rise-card/stream-kit";
import type { RiseCardData } from "@/domains/rise-card";
import { cn } from "@/lib/utils";
import type { OverlayPayload } from "@/services/overlay/overlay-data";

const STYLES = ["glass", "solid", "minimal", "card", "banner"] as const;
const COLORS = ["vocation", "brand", "gold", "green"] as const;
const BLOCKS = [
  "characterBar",
  "goal",
  "latestAchievement",
  "personalRecord",
] as const;

type Style = (typeof STYLES)[number];
type Color = (typeof COLORS)[number];
type Block = (typeof BLOCKS)[number];

type SavedConfig = {
  token: string;
  characterId: string;
  style: Style;
  color: Color;
  blocks: Partial<Record<Block, boolean>>;
};

const CARD = "rounded-[32px] bg-paper-2 shadow-[var(--shadow)]";
const TWITCH =
  "bg-[#F3E8FF] text-[#7E2FA3] dark:bg-[#2A1A3A] dark:text-[#D2AEFF]";

/** Scales the fixed 1920×1080 scene to the width of its 16:9 frame. */
function ScaledScene({ children }: { children: React.ReactNode }) {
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
      style={{
        background:
          "repeating-linear-gradient(135deg, #1A1C20 0 12px, #17191C 12px 24px)",
      }}
    >
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{
          width: OVERLAY_WIDTH,
          height: OVERLAY_HEIGHT,
          transform: `scale(${scale})`,
        }}
      >
        {children}
      </div>
    </div>
  );
}

/** Overlay settings: pick a character, blocks, style and colour, then copy the OBS link. */
export function OverlayView({ characters }: { characters: Character[] }) {
  const t = useTranslations("Dashboard.Overlay");
  const tOverlay = useTranslations("Overlay");
  const locale = useLocale();
  const [characterId, setCharacterId] = useState(characters[0]?.id ?? "");
  const [style, setStyle] = useState<Style>("glass");
  const [color, setColor] = useState<Color>("vocation");
  const [blocks, setBlocks] = useState<Record<Block, boolean>>({
    characterBar: true,
    goal: true,
    latestAchievement: true,
    personalRecord: false,
  });
  const [token, setToken] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/overlay")
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { config: SavedConfig | null } | null) => {
        const config = body?.config;
        if (!config) return;
        setToken(config.token);
        setCharacterId(config.characterId);
        setStyle(config.style);
        setColor(config.color);
        setBlocks((current) => ({
          ...current,
          ...config.blocks,
          characterBar: config.blocks.characterBar ?? current.characterBar,
        }));
      })
      .catch(() => undefined);
  }, []);

  const character = characters.find((item) => item.id === characterId);
  const { data: preview } = useQuery({
    queryKey: ["overlay-preview", characterId],
    enabled: Boolean(characterId),
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<
      (OverlayPayload & { card?: RiseCardData }) | null
    > => {
      const response = await fetch(
        `/api/overlay/preview?characterId=${encodeURIComponent(characterId)}`,
      );
      return response.ok
        ? ((await response.json()) as OverlayPayload & { card?: RiseCardData })
        : null;
    },
  });

  // Read after mount so the server and first client render agree.
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const linkBase = character
    ? `${origin}/${locale}/overlay/${encodeURIComponent(character.name)}/`
    : null;
  const link = token && linkBase ? `${linkBase}${token}` : null;
  const shownLink = linkBase
    ? `${linkBase.replace(/^https?:\/\//, "")}${token ?? t("linkPlaceholder")}`
    : "";

  const save = async (options: { creatingLink?: boolean } = {}) => {
    setSaving(true);
    try {
      const response = await fetch("/api/overlay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ characterId, style, color, blocks }),
      });
      if (!response.ok) {
        toast.error(t("saveError"));
        return;
      }
      const body = (await response.json()) as { config: SavedConfig };
      setToken(body.config.token);
      toast.success(t(options.creatingLink ? "linkCreated" : "saved"));
    } finally {
      setSaving(false);
    }
  };

  const regenerate = async () => {
    const response = await fetch("/api/overlay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "regenerate" }),
    });
    if (response.ok) {
      const body = (await response.json()) as { token: string };
      setToken(body.token);
      toast.success(t("regenerated"));
    }
  };

  const sceneData: OverlayData | null = preview
    ? { ...preview, style, color, blocks }
    : null;

  const vocationName = character?.vocation ?? "";
  // The RiseCard styles carry their own frame and data: no colour or blocks.
  const riseStyle = style === "card" || style === "banner";

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-4 pb-16 sm:px-8">
      <div className="px-1 pt-4">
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

      <div className="flex flex-wrap items-start gap-4">
        <section
          data-reveal=""
          aria-labelledby="overlay-config"
          className={cn(
            CARD,
            "flex min-w-0 flex-[1_1_360px] flex-col gap-5 p-6",
          )}
        >
          <h2 id="overlay-config" className="sr-only">
            {t("config")}
          </h2>

          <div>
            <div className="mb-2 text-[13px] text-ink-3" id="overlay-character">
              {t("character")}
            </div>
            {characters.length === 0 ? (
              <p className="text-[13px] text-ink-3">{t("noCharacters")}</p>
            ) : (
              <Select value={characterId} onValueChange={setCharacterId}>
                <SelectTrigger
                  aria-labelledby="overlay-character"
                  className="h-auto w-full gap-3 rounded-[20px] border-0 bg-paper-3 py-2.5 pl-2.5 pr-3.5 text-left text-ink"
                >
                  {character && (
                    <>
                      <ProfileFrame
                        tier={preview?.frameTier ?? "none"}
                        size={44}
                      >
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
            )}
          </div>

          <div hidden={riseStyle}>
            <div className="mb-1 text-[13px] text-ink-3">{t("blocks")}</div>
            {BLOCKS.map((block) => (
              <label
                key={block}
                htmlFor={`overlay-${block}`}
                className="flex cursor-pointer items-center justify-between gap-3 border-b border-border py-3 last:border-b-0"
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
                  checked={blocks[block]}
                  onCheckedChange={(checked) =>
                    setBlocks((current) => ({ ...current, [block]: checked }))
                  }
                />
              </label>
            ))}
          </div>

          <div>
            <div className="mb-2 text-[13px] text-ink-3">{t("styleLabel")}</div>
            <div
              role="group"
              aria-label={t("styleLabel")}
              className="flex gap-0.5 rounded-full bg-paper-3 p-1"
            >
              {STYLES.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={style === value}
                  onClick={() => setStyle(value)}
                  className={cn(
                    "h-[34px] flex-1 rounded-full text-[13px] transition-colors cursor-pointer",
                    style === value
                      ? "bg-paper-2 font-medium text-ink"
                      : "text-ink-3 hover:text-ink",
                  )}
                >
                  {t(`styles.${value}`)}
                </button>
              ))}
            </div>
            {riseStyle && (
              <p className="mt-2 text-[12px] text-ink-3">
                {t("riseStyleHint")}
              </p>
            )}
          </div>

          <div hidden={riseStyle}>
            <div className="mb-2 text-[13px] text-ink-3">{t("color")}</div>
            <div className="flex gap-2.5">
              {COLORS.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-label={t(`colors.${value}`)}
                  aria-pressed={color === value}
                  onClick={() => setColor(value)}
                  className={cn(
                    "size-11 rounded-full border-[3px] cursor-pointer",
                    color === value ? "border-ink" : "border-transparent",
                  )}
                  style={{ background: overlayAccent(value, vocationName) }}
                />
              ))}
            </div>
            <div className="mt-1.5 text-[12px] text-ink-3">
              {color === "vocation"
                ? t("colorVocationHint", { vocation: vocationName || "—" })
                : t(`colors.${color}`)}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void save()}
            disabled={saving || !characterId}
            className="h-11 self-start rounded-full bg-brand px-6 text-[14px] font-semibold text-[#0D0E10] disabled:opacity-50 cursor-pointer"
          >
            {t("save")}
          </button>
        </section>

        <div className="flex min-w-0 flex-[1.6_1_520px] flex-col gap-4">
          <section
            data-reveal=""
            aria-labelledby="overlay-preview"
            className={cn(CARD, "p-5")}
          >
            <div className="px-1 pb-3">
              <h2
                id="overlay-preview"
                className="text-[15px] font-semibold text-ink"
              >
                {t("previewTitle")}
              </h2>
            </div>
            <div role="img" aria-label={t("previewAria")}>
              <ScaledScene>
                {sceneData ? (
                  <span
                    className="absolute inset-0 flex items-center justify-center font-mono tracking-[0.1em] text-[#4A4D55]"
                    style={{ fontSize: 34 }}
                  >
                    {t("scene")}
                  </span>
                ) : (
                  <span
                    className="absolute inset-0 flex items-center justify-center text-center text-[#9A9DA5]"
                    style={{ fontSize: 40, padding: "0 240px" }}
                  >
                    {tOverlay("previewEmpty")}
                  </span>
                )}
                {sceneData && <OverlayScene data={sceneData} />}
              </ScaledScene>
            </div>
          </section>

          <section
            data-reveal=""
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
                  }}
                  className="h-11 rounded-full bg-brand px-4 text-[13px] font-semibold text-[#0D0E10] cursor-pointer"
                >
                  {t("copy")}
                </button>
              ) : (
                // The secret link is created with the first save. Offer that
                // save right here, where people look for the link.
                <button
                  type="button"
                  onClick={() => void save({ creatingLink: true })}
                  disabled={saving || !characterId}
                  className="h-11 rounded-full bg-brand px-4 text-[13px] font-semibold text-[#0D0E10] disabled:opacity-50 cursor-pointer"
                >
                  {t("generateLink")}
                </button>
              )}
            </div>
            {!token && characterId && (
              <p className="text-[13px] text-ink-3">{t("generateHint")}</p>
            )}
            <ol className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(["step1", "step2", "step3"] as const).map((step, i) => (
                <li
                  key={step}
                  className="rounded-[18px] bg-paper-3 px-3.5 py-3 text-[13px] text-ink"
                >
                  <span className="mb-0.5 block font-semibold">{i + 1}</span>
                  {t(step)}
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[12px] text-ink-3">{t("warning")}</p>
              {token && (
                <button
                  type="button"
                  onClick={regenerate}
                  className="h-11 rounded-full bg-paper-3 px-4 text-[13px] text-ink cursor-pointer hover:bg-paper-4"
                >
                  {t("regenerate")}
                </button>
              )}
            </div>
          </section>
        </div>
      </div>

      {character && <StreamKit name={character.name} />}
    </div>
  );
}
