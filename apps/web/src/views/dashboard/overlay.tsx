"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { Character } from "@/components/dashboard/character-grid";
import { cn } from "@/lib/utils";

const STYLES = ["glass", "solid", "minimal"] as const;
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

function Pill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-10 rounded-full px-4 text-[13px] font-medium transition-colors",
        active
          ? "bg-brand text-[#0d0e10]"
          : "bg-paper-3 text-ink-2 hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

/** Overlay settings: pick a character, style, colour and blocks, then copy the OBS link. */
export function OverlayView({ characters }: { characters: Character[] }) {
  const t = useTranslations("Dashboard.Overlay");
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
  const link =
    token && character && typeof window !== "undefined"
      ? `${window.location.origin}/${locale}/overlay/${encodeURIComponent(character.name)}/${token}`
      : null;

  const save = async () => {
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
      toast.success(t("saved"));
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

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="font-display text-[44px] font-medium leading-none tracking-[-0.02em] text-ink">
          {t("title")}
        </h1>
        <p className="mt-3 max-w-[60ch] text-[14px] text-ink-2">{t("intro")}</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <section className="flex flex-col gap-5 rounded-[28px] bg-paper-2 p-6">
          <div className="flex flex-col gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-3">
              {t("character")}
            </span>
            <div className="flex flex-wrap gap-2">
              {characters.map((item) => (
                <Pill
                  key={item.id}
                  active={item.id === characterId}
                  onClick={() => setCharacterId(item.id)}
                >
                  {item.name}
                </Pill>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-3">
              {t("style")}
            </span>
            <div className="flex flex-wrap gap-2">
              {STYLES.map((value) => (
                <Pill
                  key={value}
                  active={style === value}
                  onClick={() => setStyle(value)}
                >
                  {t(`styles.${value}`)}
                </Pill>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-3">
              {t("color")}
            </span>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((value) => (
                <Pill
                  key={value}
                  active={color === value}
                  onClick={() => setColor(value)}
                >
                  {t(`colors.${value}`)}
                </Pill>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-3">
              {t("blocks")}
            </span>
            <div className="flex flex-wrap gap-2">
              {BLOCKS.map((block) => (
                <Pill
                  key={block}
                  active={blocks[block]}
                  onClick={() =>
                    setBlocks((current) => ({
                      ...current,
                      [block]: !current[block],
                    }))
                  }
                >
                  {t(`blockLabels.${block}`)}
                </Pill>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={save}
            disabled={saving || !characterId}
            className="h-11 self-start rounded-full bg-brand px-6 text-[14px] font-medium text-[#0d0e10] disabled:opacity-50"
          >
            {t("save")}
          </button>
        </section>

        <section className="flex flex-col gap-4">
          <div className="relative aspect-video w-full overflow-hidden rounded-[28px] bg-[linear-gradient(135deg,#1e1f38,#0d0e10)]">
            <span className="absolute left-4 top-4 font-mono text-[11px] text-ink-3">
              16:9
            </span>
          </div>

          {link && (
            <div className="flex flex-col gap-3 rounded-[28px] bg-paper-2 p-6">
              <code className="break-all rounded-[16px] bg-paper-3 p-3 font-mono text-[12px] text-ink-2">
                {link}
              </code>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(link);
                    toast.success(t("copied"));
                  }}
                  className="h-10 rounded-full bg-brand px-5 text-[13px] font-medium text-[#0d0e10]"
                >
                  {t("copy")}
                </button>
                <button
                  type="button"
                  onClick={regenerate}
                  className="h-10 rounded-full bg-paper-3 px-5 text-[13px] font-medium text-ink"
                >
                  {t("regenerate")}
                </button>
              </div>
              <p className="font-mono text-[12px] text-gold-text">
                {t("warning")}
              </p>
            </div>
          )}

          <ol className="flex flex-col gap-2 rounded-[28px] bg-paper-2 p-6 text-[14px] text-ink-2">
            <li className="font-medium text-ink">{t("steps")}</li>
            <li>1. {t("step1")}</li>
            <li>2. {t("step2")}</li>
            <li>3. {t("step3")}</li>
          </ol>
        </section>
      </div>
    </div>
  );
}
