"use client";

import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { TOOL_PAGE_CLASS, ToolHeader } from "@/components/tools/tool-header";
import {
  BOSS_ROOM_MAX_MECHANICS,
  createBossRoomSchema,
  MECHANIC_MAX_INTERVAL_SECONDS,
} from "@/domains/boss-room";
import {
  BOSS_PRESETS_KEY,
  type BossPreset,
  bossChips,
  parseBossPresets,
  withBossPreset,
} from "@/domains/boss-room/presets";
import { useRouter } from "@/i18n/routing";
import { track } from "@/lib/analytics";
import { ROOM_JOIN_VIA_KEY } from "@/lib/room-join-via";

interface DraftMechanic {
  name: string;
  /** NaN while the input is empty; the schema rejects it on submit. */
  intervalSeconds: number;
  voiceAlert: string;
  preAlertSeconds?: number;
}

const MECHANIC_COLORS = ["#FF8FC4", "#8C8DFF", "#F6D365"] as const;
const DEFAULT_INTERVAL_SECONDS = 60;
const ROOM_CODE_PREFIX = "RISE-";

const fieldClass =
  "h-11 rounded-[14px] bg-paper-3 px-3.5 text-sm text-ink outline-none placeholder:text-ink-3 focus-visible:ring-2 focus-visible:ring-brand";

export default function BossCompanionView() {
  const router = useRouter();
  const params = useParams();
  const locale = String(params?.locale ?? "pt");
  const t = useTranslations("BossCompanionPage");
  const tl = useTranslations("BossCompanionPage.lobby");

  const [loading, setLoading] = useState(false);
  const [bossName, setBossName] = useState("");
  const defaultMechanics = (): DraftMechanic[] =>
    [1, 2, 3].map((number) => ({
      name: tl("defaultMechanicName", { number }),
      intervalSeconds: [30, 45, 90][number - 1],
      voiceAlert: tl("defaultVoiceAlert", { number }),
    }));
  const [mechanics, setMechanics] = useState<DraftMechanic[]>(defaultMechanics);
  const [presets, setPresets] = useState<BossPreset[]>([]);
  // A chip only overwrites timings the player has not typed over.
  const [edited, setEdited] = useState(false);

  useEffect(() => {
    try {
      setPresets(parseBossPresets(localStorage.getItem(BOSS_PRESETS_KEY)));
    } catch {
      // Storage blocked: the suggestions still fill the name.
    }
  }, []);

  const pickBoss = (name: string, preset: BossPreset | null) => {
    setBossName(name);
    if (preset) {
      setMechanics(preset.mechanics);
      setEdited(false);
    } else if (!edited) {
      setMechanics(defaultMechanics());
    }
  };
  const [joinCode, setJoinCode] = useState("");

  const handleAddMechanic = () => {
    if (mechanics.length >= BOSS_ROOM_MAX_MECHANICS) return;
    setEdited(true);
    const number = mechanics.length + 1;
    setMechanics([
      ...mechanics,
      {
        name: tl("defaultMechanicName", { number }),
        intervalSeconds: DEFAULT_INTERVAL_SECONDS,
        voiceAlert: tl("defaultVoiceAlert", { number }),
      },
    ]);
  };

  const handleRemoveMechanic = (index: number) => {
    if (mechanics.length <= 1) {
      toast.error(tl("minOneMechanic"));
      return;
    }
    setEdited(true);
    setMechanics(mechanics.filter((_, i) => i !== index));
  };

  const handleMechanicChange = (
    index: number,
    patch: Partial<DraftMechanic>,
  ) => {
    setEdited(true);
    setMechanics(
      mechanics.map((m, i) => (i === index ? { ...m, ...patch } : m)),
    );
  };

  const handleCreateRoom = async () => {
    if (!bossName.trim()) {
      toast.error(tl("nameRequired"));
      return;
    }
    // Same schema the server enforces, so a bad timing never reaches it.
    const parsed = createBossRoomSchema.safeParse({ bossName, mechanics });
    if (!parsed.success) {
      toast.error(
        tl("invalidMechanics", { max: MECHANIC_MAX_INTERVAL_SECONDS }),
      );
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      if (!response.ok) throw new Error("create-room-failed");

      const data = await response.json();
      // Keep the host token locally so this browser is recognised as the host.
      localStorage.setItem(`rise-host-${data.inviteCode}`, data.hostToken);

      try {
        localStorage.setItem(
          BOSS_PRESETS_KEY,
          JSON.stringify(
            withBossPreset(presets, {
              bossName: bossName.trim(),
              mechanics: parsed.data.mechanics,
            }),
          ),
        );
      } catch {
        // Presets are a convenience: a full or blocked storage is fine.
      }

      track("boss_room_created", {
        mechanics_count: parsed.data.mechanics.length,
      });
      const roomPath = `/tools/boss-companion/${data.inviteCode}`;
      try {
        await navigator.clipboard.writeText(
          `${window.location.origin}/${locale}${roomPath}`,
        );
        toast.success(tl("created"));
      } catch {
        toast.success(tl("createdNoCopy"));
      }
      router.push(roomPath);
    } catch (error) {
      console.error(error);
      toast.error(tl("createError"));
    } finally {
      setLoading(false);
    }
  };

  const handleJoinRoom = () => {
    const suffix = joinCode
      .trim()
      .toUpperCase()
      .replace(new RegExp(`^${ROOM_CODE_PREFIX}`), "");
    if (!suffix) {
      toast.error(tl("joinError"));
      return;
    }
    // The room page sends boss_room_joined once the seat is confirmed.
    try {
      sessionStorage.setItem(ROOM_JOIN_VIA_KEY, "code");
    } catch {
      // Storage blocked: the join is then counted as an invite link.
    }
    router.push(`/tools/boss-companion/${ROOM_CODE_PREFIX}${suffix}`);
  };

  const steps = [tl("step1"), tl("step2"), tl("step3")];

  return (
    <div className={TOOL_PAGE_CLASS}>
      <ToolHeader
        backLabel={tl("arsenal")}
        title={t("title")}
        description={tl("subtitle")}
      />

      <div className="flex flex-wrap items-stretch gap-4">
        <section
          aria-labelledby="boss-join"
          className="flex min-w-0 flex-[1_1_380px] flex-col gap-4 rounded-[32px] bg-paper-2 p-7 shadow-[var(--shadow)]"
          style={{
            backgroundImage:
              "radial-gradient(90% 90% at 0% 0%, rgba(255,111,181,0.16), rgba(255,111,181,0) 60%)",
          }}
        >
          <h2
            id="boss-join"
            className="font-display text-[28px] font-semibold tracking-[-0.015em] text-ink"
            style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
          >
            {tl("joinTitle")}
          </h2>
          <p className="text-ink-2">{tl("joinDescription")}</p>
          <form
            className="flex h-16 items-center rounded-full bg-paper-2 pl-[22px] pr-2 shadow-[var(--shadow)] focus-within:ring-2 focus-within:ring-brand"
            onSubmit={(e) => {
              e.preventDefault();
              handleJoinRoom();
            }}
          >
            <span aria-hidden="true" className="font-mono text-lg text-ink-3">
              {ROOM_CODE_PREFIX}
            </span>
            <input
              aria-label={`${tl("joinInputLabel")} (${ROOM_CODE_PREFIX})`}
              placeholder={tl("joinPlaceholder")}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent font-mono text-lg uppercase tracking-[0.08em] text-ink outline-none placeholder:text-ink-3"
            />
            <button
              type="submit"
              className="press flex h-12 items-center rounded-full bg-brand px-[22px] font-semibold text-[#0d0e10]"
            >
              {tl("joinButton")}
            </button>
          </form>
          <ol className="mt-auto grid grid-cols-1 gap-2 sm:grid-cols-3">
            {steps.map((step, i) => (
              <li key={step} className="rounded-[20px] bg-paper-2 p-3.5">
                <span className="flex size-[26px] items-center justify-center rounded-full bg-paper-3 text-xs font-semibold text-ink">
                  {i + 1}
                </span>
                <span className="mt-2 block text-[13px] text-ink">{step}</span>
              </li>
            ))}
          </ol>
        </section>

        <section
          aria-labelledby="boss-create"
          className="flex min-w-0 flex-[1.3_1_480px] flex-col gap-3.5 rounded-[32px] bg-paper-2 p-7 shadow-[var(--shadow)]"
        >
          <h2
            id="boss-create"
            className="font-display text-[28px] font-semibold tracking-[-0.015em] text-ink"
            style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
          >
            {tl("createTitle")}
          </h2>

          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] text-ink-2">
              {tl("bossNameLabel")}
            </span>
            <input
              value={bossName}
              onChange={(e) => setBossName(e.target.value)}
              placeholder={tl("bossNamePlaceholder")}
              className="h-12 rounded-2xl bg-paper-3 px-4 text-[15px] text-ink outline-none placeholder:text-ink-3 focus-visible:ring-2 focus-visible:ring-brand"
            />
          </label>

          <div
            role="group"
            aria-label={tl("presetsLabel")}
            className="flex flex-wrap gap-1.5"
          >
            {bossChips(presets).map(({ name, preset }) => {
              const active =
                name.toLowerCase() === bossName.trim().toLowerCase();
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={active}
                  onClick={() => pickBoss(name, preset)}
                  className={`press inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-[13px] sm:min-h-9 ${
                    active ? "bg-ink text-paper" : "bg-paper-3 text-ink"
                  }`}
                >
                  {name}
                  {preset && (
                    <span className={active ? "opacity-70" : "text-ink-2"}>
                      {tl("presetSaved")}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-1 flex items-center justify-between">
            <span className="text-[13px] text-ink-2">
              {tl("mechanicsLabel")}
            </span>
            <button
              type="button"
              onClick={handleAddMechanic}
              className="press h-11 rounded-full bg-paper-3 px-4 text-[13px] text-ink sm:h-8 sm:px-3"
            >
              {tl("addMechanic")}
            </button>
          </div>

          {mechanics.map((mec, index) => (
            <div
              key={index}
              className="grid grid-cols-[1fr_44px] items-center gap-2 md:grid-cols-[minmax(0,1.2fr)_110px_minmax(0,1.6fr)_44px]"
            >
              <div className={`${fieldClass} flex items-center gap-2.5`}>
                <span
                  aria-hidden="true"
                  className="size-2.5 flex-none rounded-full"
                  style={{
                    background: MECHANIC_COLORS[index % MECHANIC_COLORS.length],
                  }}
                />
                <input
                  aria-label={tl("mechanicNameNumbered", { number: index + 1 })}
                  value={mec.name}
                  onChange={(e) =>
                    handleMechanicChange(index, { name: e.target.value })
                  }
                  className="min-w-0 flex-1 bg-transparent outline-none"
                />
              </div>
              <button
                type="button"
                aria-label={tl("removeMechanicNamed", {
                  name: mec.name || index + 1,
                })}
                onClick={() => handleRemoveMechanic(index)}
                className="press size-11 rounded-full text-ink-2 hover:bg-paper-3 hover:text-ink md:order-last"
              >
                ×
              </button>
              <div
                className={`${fieldClass} col-span-2 flex items-center justify-between tabular-nums md:col-span-1`}
              >
                <input
                  type="number"
                  min={1}
                  max={MECHANIC_MAX_INTERVAL_SECONDS}
                  step={1}
                  aria-label={tl("intervalSecondsNumbered", {
                    number: index + 1,
                  })}
                  value={
                    Number.isNaN(mec.intervalSeconds) ? "" : mec.intervalSeconds
                  }
                  onChange={(e) =>
                    handleMechanicChange(index, {
                      intervalSeconds: Number.parseInt(e.target.value, 10),
                    })
                  }
                  className="w-full min-w-0 bg-transparent outline-none"
                />
                <span aria-hidden="true" className="text-xs text-ink-3">
                  s
                </span>
              </div>
              <input
                aria-label={tl("spokenTextNumbered", { number: index + 1 })}
                value={mec.voiceAlert}
                onChange={(e) =>
                  handleMechanicChange(index, { voiceAlert: e.target.value })
                }
                className={`${fieldClass} col-span-2 min-w-0 text-[13px] text-ink-2 md:col-span-1`}
              />
            </div>
          ))}

          <p className="text-xs text-ink-2">{tl("hint")}</p>

          <button
            type="button"
            onClick={handleCreateRoom}
            disabled={loading}
            className="press mt-auto flex h-[50px] items-center justify-center rounded-full bg-ink font-semibold text-paper disabled:opacity-60"
          >
            {loading ? tl("creating") : tl("createButton")}
          </button>
        </section>
      </div>
    </div>
  );
}
