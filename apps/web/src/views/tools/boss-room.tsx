"use client";

import { SpeakerHighIcon, SpeakerXIcon } from "@phosphor-icons/react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@tibiarise/ui";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { TOOL_PAGE_CLASS, ToolHeader } from "@/components/tools/tool-header";
import { useGetUserCharacters } from "@/queries/user-data.query";

const MECHANIC_COLORS = ["#FF8FC4", "#8C8DFF", "#F6D365"] as const;
const PERSON_COLORS = ["#FFD25E", "#8C8DFF", "#6BE3A2", "#FFA676", "#FF8FC4"];

interface Participant {
  id: string;
  name: string;
  audio: boolean;
}

/** Random id for this tab, so the room can tell who is connected. */
function getParticipantId() {
  const key = "rise-room-participant";
  try {
    const stored = sessionStorage.getItem(key);
    if (stored) return stored;
    const id = crypto.randomUUID();
    sessionStorage.setItem(key, id);
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

interface Mechanic {
  id: string;
  name: string;
  intervalSeconds: number;
  voiceAlert: string;
  preAlertSeconds: number;
}

interface RoomState {
  status: "IDLE" | "RUNNING" | "PAUSED";
  startedAt: string | null;
  pausedAt: string | null;
  elapsedMs: number;
  mechanics: Mechanic[];
  bossName: string;
}

interface BossRoomViewProps {
  initialRoom: RoomState & { id: string; inviteCode: string };
}

export default function BossRoomView({ initialRoom }: BossRoomViewProps) {
  const t = useTranslations("BossRoom");
  const tPage = useTranslations("BossCompanionPage");
  const tLobby = useTranslations("BossCompanionPage.lobby");
  const tBosses = useTranslations("bosses");
  const inviteCode = initialRoom.inviteCode;
  const { data: session } = useSession();
  const { data: myCharacters } = useGetUserCharacters(
    session?.user?.email ?? "",
  );
  const [participantId, setParticipantId] = useState<string | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);

  const translateText = useCallback(
    (text: string) => {
      if (text.startsWith("bosses.")) {
        try {
          const parts = text.split(".");
          const key = parts.slice(1).join(".");
          return tBosses(key);
        } catch (_err) {
          return text;
        }
      }
      return text;
    },
    [tBosses],
  );

  // Local state initialized with server pre-load
  const [room, setRoom] = useState<RoomState>(initialRoom);
  const [isHost, setIsHost] = useState(false);
  const [hostToken, setHostToken] = useState<string | null>(null);

  // Time metrics
  const [elapsed, setElapsed] = useState(0);

  // Audio / Speech State
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [speechVolume, setSpeechVolume] = useState(1); // 0 to 1
  const [speechRate, setSpeechRate] = useState(1); // 0.5 to 2
  const [availableVoices, setAvailableVoices] = useState<
    SpeechSynthesisVoice[]
  >([]);
  const [selectedVoiceName, setSelectedVoiceName] = useState<string>("");

  // UI Dialog / Edit state
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [editMechanics, setEditMechanics] = useState<Mechanic[]>([]);

  // Refs for precise time loops
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const lastSpokenRef = useRef<Record<string, number>>({});

  // Check if current browser is the host on mount
  useEffect(() => {
    const token = localStorage.getItem(`rise-host-${inviteCode}`);
    if (token) {
      setIsHost(true);
      setHostToken(token);
    }

    // Load available Web Speech TTS voices
    const loadVoices = () => {
      if (typeof window !== "undefined" && window.speechSynthesis) {
        const voices = window.speechSynthesis.getVoices();
        setAvailableVoices(voices);

        // Select a default voice (preferably PT-BR/PT or standard)
        const defaultVoice =
          voices.find((v) => v.lang.includes("PT") || v.lang.includes("pt")) ||
          voices.find((v) => v.lang.includes("EN") || v.lang.includes("en")) ||
          voices[0];

        if (defaultVoice) {
          setSelectedVoiceName(defaultVoice.name);
        }
      }
    };

    loadVoices();
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, [inviteCode]);

  // Connect to SSE Endpoint to receive real-time sync packets
  useEffect(() => {
    const pid = getParticipantId();
    setParticipantId(pid);
    const eventSource = new EventSource(
      `/api/rooms/${inviteCode}/events?pid=${encodeURIComponent(pid)}`,
    );

    eventSource.addEventListener("room-sync", (event: MessageEvent) => {
      const data = JSON.parse(event.data);
      setRoom(data);
      setEditMechanics(data.mechanics);
    });

    eventSource.addEventListener("room-update", (event: MessageEvent) => {
      const data = JSON.parse(event.data);
      setRoom(data);
      setEditMechanics(data.mechanics);
      toast.info(t("roomUpdated"));
    });

    eventSource.addEventListener("room-presence", (event: MessageEvent) => {
      setParticipants(JSON.parse(event.data));
    });

    eventSource.onerror = (err) => {
      console.error("SSE connection error, attempting reconnect...", err);
    };

    return () => {
      eventSource.close();
    };
  }, [inviteCode, t]);

  // High-precision clock countdown loop
  useEffect(() => {
    // Stop any existing intervals
    if (timerRef.current) clearInterval(timerRef.current);

    const updateClock = () => {
      if (room.status === "RUNNING" && room.startedAt) {
        const now = Date.now();
        const start = new Date(room.startedAt).getTime();
        const delta = now - start;
        const currentElapsed = room.elapsedMs + delta;
        setElapsed(currentElapsed);
      } else if (room.status === "PAUSED") {
        setElapsed(room.elapsedMs);
      } else {
        setElapsed(0);
        // Reset spoken states when idle
        lastSpokenRef.current = {};
      }
    };

    updateClock(); // Run once immediately

    timerRef.current = setInterval(updateClock, 100);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [room.status, room.startedAt, room.elapsedMs]);

  // Tell the room who this is and whether the voice alerts are on.
  const displayName = myCharacters?.[0]?.name ?? "";
  const voiceOn = audioUnlocked && audioEnabled;
  const isConnected = participants.some((p) => p.id === participantId);
  useEffect(() => {
    if (!participantId || !isConnected) return;
    fetch(`/api/rooms/${inviteCode}/presence`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pid: participantId,
        name: displayName,
        audio: voiceOn,
      }),
    }).catch(() => {});
  }, [participantId, isConnected, inviteCode, displayName, voiceOn]);

  // Browser Speak engine trigger
  const speakAlert = useCallback(
    (text: string) => {
      if (typeof window === "undefined" || !window.speechSynthesis) return;

      // Cancel any active queues to prevent overlaps/delays during tight combat
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.volume = speechVolume;
      utterance.rate = speechRate;

      if (selectedVoiceName) {
        const voice = availableVoices.find((v) => v.name === selectedVoiceName);
        if (voice) utterance.voice = voice;
      }

      window.speechSynthesis.speak(utterance);
    },
    [speechVolume, speechRate, selectedVoiceName, availableVoices],
  );

  // Trigger voice synthesizer based on sync elapsed clock
  useEffect(() => {
    if (!audioUnlocked || !audioEnabled || room.status !== "RUNNING") return;

    room.mechanics.forEach((mec) => {
      const intervalMs = mec.intervalSeconds * 1000;
      const currentCycle = Math.floor(elapsed / intervalMs);
      const nextTrigger = (currentCycle + 1) * intervalMs;
      const remainingMs = nextTrigger - elapsed;
      const remainingSec = Math.ceil(remainingMs / 1000);

      // Trigger TTS at the exact pre-alert mark once per cycle index
      if (
        remainingSec === mec.preAlertSeconds &&
        lastSpokenRef.current[mec.id] !== currentCycle
      ) {
        lastSpokenRef.current[mec.id] = currentCycle;
        speakAlert(translateText(mec.voiceAlert));
      }
    });
  }, [
    elapsed,
    room.mechanics,
    audioUnlocked,
    audioEnabled,
    room.status,
    speakAlert,
    translateText,
  ]);

  // Safe Browser Audio Unlock Capsule
  const unlockAudio = () => {
    setAudioUnlocked(true);
    // Play a brief silent test statement to initialize TTS permission scope
    speakAlert(t("successSpeech"));
    toast.success(t("successToast"));
  };

  // Host Actions Post handler
  const sendRoomAction = async (
    action: string,
    updatedMechanics?: Mechanic[],
  ) => {
    if (!isHost || !hostToken) return;

    try {
      const response = await fetch(`/api/rooms/${inviteCode}/action`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-host-token": hostToken,
        },
        body: JSON.stringify({
          action,
          mechanics: updatedMechanics,
        }),
      });

      if (!response.ok) {
        throw new Error("room-action-failed");
      }
    } catch (err) {
      console.error(err);
      toast.error(t("syncError"));
    }
  };

  const formatStopwatch = (ms: number) => {
    const totalSecs = Math.floor(ms / 1000);
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // Copy Invite Code / Share Link
  const copyInvite = () => {
    if (typeof window === "undefined") return;
    navigator.clipboard.writeText(window.location.href);
    toast.success(t("copied"));
  };

  // Live Mechanics adjustments dialog handlers
  const handleAddEditMechanic = () => {
    setEditMechanics([
      ...editMechanics,
      {
        id: Math.random().toString(36).substring(2),
        name: t("newMechanicName"),
        intervalSeconds: 60,
        voiceAlert: t("newMechanicVoice"),
        preAlertSeconds: 5,
      },
    ]);
  };

  const handleRemoveEditMechanic = (id: string) => {
    if (editMechanics.length <= 1) {
      toast.error(t("minOneMechanic"));
      return;
    }
    setEditMechanics(editMechanics.filter((m) => m.id !== id));
  };

  const handleEditMechanicChange = (
    id: string,
    field: keyof Mechanic,
    value: string | number,
  ) => {
    setEditMechanics(
      editMechanics.map((m) => (m.id === id ? { ...m, [field]: value } : m)),
    );
  };

  const saveLiveMechanics = async () => {
    await sendRoomAction("UPDATE_MECHANICS", editMechanics);
    setIsSettingsOpen(false);
    toast.success(t("mechanicsUpdated"));
  };

  const timerCircumference = 2 * Math.PI * 104;
  const timerFraction = (elapsed % 60000) / 60000;
  const mechCircumference = 2 * Math.PI * 30;
  const isRunning = room.status === "RUNNING";
  const statusLabel =
    room.status === "RUNNING"
      ? t("statusRunning")
      : room.status === "PAUSED"
        ? t("statusPaused")
        : t("statusIdle");
  const upcoming = room.mechanics
    .map((mec, index) => {
      const intervalMs = Math.max(1, mec.intervalSeconds) * 1000;
      const remainingMs =
        (Math.floor(elapsed / intervalMs) + 1) * intervalMs - elapsed;
      return {
        mec,
        color: MECHANIC_COLORS[index % MECHANIC_COLORS.length],
        remainingSec: Math.max(0, Math.ceil(remainingMs / 1000)),
        fraction: Math.max(0, Math.min(1, remainingMs / intervalMs)),
      };
    })
    .sort((a, b) => a.remainingSec - b.remainingSec);

  const surface = "rounded-[28px] bg-paper-2 shadow-[var(--shadow)]";
  const pillButton =
    "press inline-flex items-center justify-center rounded-full font-medium disabled:opacity-60";

  return (
    <div className={TOOL_PAGE_CLASS}>
      <ToolHeader
        backLabel={tLobby("arsenal")}
        title={translateText(room.bossName)}
        trail={[{ label: tPage("title"), href: "/tools/boss-companion" }]}
        showTitle={false}
      />

      <div className="flex flex-col gap-4">
        {!audioUnlocked && (
          <div className="flex flex-wrap items-center gap-3 rounded-full bg-brand-tint py-2 pl-5 pr-2 text-brand-text">
            <SpeakerHighIcon size={18} aria-hidden="true" />
            <p className="min-w-0 flex-1 text-sm">{t("voiceBanner")}</p>
            <button
              type="button"
              onClick={unlockAudio}
              className={`${pillButton} h-11 bg-brand px-[18px] text-sm font-semibold text-[#0d0e10] sm:h-[38px]`}
            >
              {t("voiceButton")}
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-stretch gap-4">
          <section
            aria-labelledby="boss-room-title"
            className="flex min-w-0 flex-[1_1_360px] flex-col items-center gap-[18px] rounded-[36px] bg-paper-2 p-7 shadow-[var(--shadow)]"
          >
            <div className="flex items-center justify-between gap-3 self-stretch">
              <div>
                <div className="text-xs text-ink-2">{t("roomLabel")}</div>
                <h1
                  id="boss-room-title"
                  className="font-display text-[26px] font-semibold tracking-[-0.015em] text-ink"
                  style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
                >
                  {translateText(room.bossName)}
                </h1>
              </div>
              <button
                type="button"
                onClick={copyInvite}
                className={`${pillButton} h-11 bg-paper-3 px-3.5 font-mono text-[13px] text-ink sm:h-9`}
              >
                {t("copyCode", { code: inviteCode })}
              </button>
            </div>

            <div
              role="timer"
              aria-label={t("timerLabel", { time: formatStopwatch(elapsed) })}
              className="relative size-[240px]"
            >
              <svg
                width="240"
                height="240"
                viewBox="0 0 240 240"
                aria-hidden="true"
                className="-rotate-90"
              >
                <circle
                  cx="120"
                  cy="120"
                  r="104"
                  fill="none"
                  stroke="var(--paper-3)"
                  strokeWidth="14"
                />
                <circle
                  cx="120"
                  cy="120"
                  r="104"
                  fill="none"
                  stroke="var(--brand)"
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray={`${(timerCircumference * timerFraction).toFixed(1)} ${timerCircumference.toFixed(1)}`}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-[52px] font-medium tracking-[-0.02em] text-ink">
                  {formatStopwatch(elapsed)}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[13px] text-brand-text">
                  <span
                    aria-hidden="true"
                    className={`size-2 rounded-full ${isRunning ? "bg-brand" : "bg-ink-4"}`}
                  />
                  {statusLabel}
                </span>
              </div>
            </div>

            {isHost ? (
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => sendRoomAction(isRunning ? "PAUSE" : "START")}
                  className={`${pillButton} h-12 bg-ink px-[26px] text-paper`}
                >
                  {isRunning ? t("pause") : t("start")}
                </button>
                <button
                  type="button"
                  onClick={() => sendRoomAction("RESET")}
                  className={`${pillButton} h-12 bg-paper-3 px-5 text-ink`}
                >
                  {t("reset")}
                </button>
                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(true)}
                  className={`${pillButton} h-12 bg-paper-3 px-5 text-ink`}
                >
                  {t("adjust")}
                </button>
              </div>
            ) : (
              <p className="rounded-full bg-paper-3 px-4 py-2 text-[13px] text-ink-2">
                {t("waitingHost")}
              </p>
            )}

            {participants.length > 0 && (
              <div className="self-stretch border-t border-border pt-4">
                <h2
                  id="boss-room-people"
                  className="mb-2.5 text-xs font-normal text-ink-2"
                >
                  {t("inRoom", { count: participants.length })}
                </h2>
                <ul
                  aria-labelledby="boss-room-people"
                  className="flex flex-wrap gap-1.5"
                >
                  {participants.map((person, index) => {
                    const isMe = person.id === participantId;
                    const name = person.name || t("guest", { n: index + 1 });
                    return (
                      <li
                        key={person.id}
                        className="inline-flex items-center gap-2 rounded-full bg-paper-3 py-1 pl-1 pr-3 text-[13px] text-ink"
                      >
                        <span
                          aria-hidden="true"
                          className="inline-flex size-[26px] items-center justify-center rounded-full text-xs font-semibold text-[#0d0e10]"
                          style={{
                            background:
                              PERSON_COLORS[index % PERSON_COLORS.length],
                          }}
                        >
                          {name.charAt(0).toUpperCase()}
                        </span>
                        {isMe ? t("you", { name }) : name}
                        <span
                          aria-hidden="true"
                          title={person.audio ? t("voiceOn") : t("voiceOff")}
                          className={`size-2 rounded-full ${person.audio ? "bg-[#167A43] dark:bg-[#6BE3A2]" : "bg-ink-3"}`}
                        />
                        <span className="sr-only">
                          {person.audio ? t("voiceOn") : t("voiceOff")}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </section>

          <section
            aria-labelledby="boss-room-mechanics"
            className="flex min-w-0 flex-[1.4_1_480px] flex-col gap-3"
          >
            <h2
              id="boss-room-mechanics"
              className="mx-1 mt-1 text-[15px] font-semibold text-ink"
            >
              {t("upcoming")}
            </h2>

            {upcoming.map(({ mec, color, remainingSec, fraction }) => {
              const soon = isRunning && remainingSec <= mec.preAlertSeconds;
              return (
                <div
                  key={mec.id}
                  className={`${surface} flex items-center gap-[18px] px-[22px] py-[18px] ${soon ? "!bg-[#FFF0F6] dark:!bg-[#2A1A24]" : ""}`}
                >
                  <div className="relative size-[72px] flex-none">
                    <svg
                      width="72"
                      height="72"
                      viewBox="0 0 72 72"
                      aria-hidden="true"
                      className="-rotate-90"
                    >
                      <circle
                        cx="36"
                        cy="36"
                        r="30"
                        fill="none"
                        stroke="var(--paper-3)"
                        strokeWidth="7"
                      />
                      <circle
                        cx="36"
                        cy="36"
                        r="30"
                        fill="none"
                        stroke={color}
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeDasharray={`${(mechCircumference * (1 - fraction)).toFixed(1)} ${mechCircumference.toFixed(1)}`}
                      />
                    </svg>
                    <span className="absolute inset-0 flex items-center justify-center font-mono text-lg font-medium text-ink">
                      {remainingSec}s
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[17px] font-semibold text-ink">
                      {translateText(mec.name)}
                    </div>
                    <div className="text-[13px] text-ink-2">
                      {t("every", {
                        seconds: mec.intervalSeconds,
                        say: translateText(mec.voiceAlert),
                      })}
                    </div>
                  </div>
                  {soon && (
                    <span
                      className="rounded-full px-3 py-1 text-xs font-semibold text-[#0d0e10]"
                      style={{ background: color }}
                    >
                      {t("now")}
                    </span>
                  )}
                </div>
              );
            })}

            <div
              className={`${surface} grid grid-cols-1 gap-4 px-[22px] py-[18px] text-[13px] sm:grid-cols-3`}
            >
              <div>
                <div className="flex items-center justify-between text-ink-2">
                  <label htmlFor="boss-volume">{t("volume")}</label>
                  <button
                    type="button"
                    aria-pressed={!audioEnabled}
                    aria-label={
                      audioEnabled ? t("muteVoice") : t("unmuteVoice")
                    }
                    onClick={() => setAudioEnabled(!audioEnabled)}
                    className="press -my-2 flex size-11 items-center justify-center rounded-full text-ink hover:bg-paper-3"
                  >
                    {audioEnabled ? (
                      <SpeakerHighIcon size={16} aria-hidden="true" />
                    ) : (
                      <SpeakerXIcon size={16} aria-hidden="true" />
                    )}
                  </button>
                </div>
                <input
                  id="boss-volume"
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={speechVolume}
                  onChange={(e) =>
                    setSpeechVolume(Number.parseFloat(e.target.value))
                  }
                  className="mt-1 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-paper-3 accent-[var(--ink)]"
                />
              </div>
              <div>
                <label htmlFor="boss-speed" className="block text-ink-2">
                  {t("speed")}
                </label>
                <input
                  id="boss-speed"
                  type="range"
                  min="0.5"
                  max="2"
                  step="0.1"
                  value={speechRate}
                  onChange={(e) =>
                    setSpeechRate(Number.parseFloat(e.target.value))
                  }
                  className="mt-3.5 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-paper-3 accent-[var(--ink)]"
                />
              </div>
              <div>
                <Label className="block text-ink-2">{t("voice")}</Label>
                <Select
                  value={selectedVoiceName}
                  onValueChange={setSelectedVoiceName}
                >
                  <SelectTrigger
                    aria-label={t("voice")}
                    className="mt-1 h-11 w-full rounded-full border-0 bg-paper-3 px-3 text-[13px] text-ink"
                  >
                    <SelectValue placeholder={t("voicePlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {availableVoices.map((voice) => (
                      <SelectItem key={voice.voiceURI} value={voice.name}>
                        {voice.name} ({voice.lang})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </section>
        </div>
      </div>

      <DialogPrimitive.Root
        open={isSettingsOpen}
        onOpenChange={(open) => {
          if (!open) setEditMechanics(room.mechanics);
          setIsSettingsOpen(open);
        }}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-paper/85" />
          <DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-50 max-h-[85vh] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 space-y-6 overflow-y-auto rounded-[28px] bg-paper-2 p-6 shadow-[var(--shadow-lg)] focus:outline-none">
            <div>
              <DialogPrimitive.Title
                className="font-display text-2xl font-semibold text-ink"
                style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
              >
                {t("settingsTitle")}
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="mt-1 text-[13px] text-ink-2">
                {t("settingsDescription")}
              </DialogPrimitive.Description>
            </div>

            <div className="space-y-3">
              {editMechanics.map((mec) => (
                <div
                  key={mec.id}
                  className="grid grid-cols-1 items-end gap-3 rounded-[20px] bg-paper-3 p-4 md:grid-cols-12"
                >
                  <div className="md:col-span-4">
                    <Label
                      htmlFor={`${mec.id}-name`}
                      className="mb-1 block text-xs text-ink-2"
                    >
                      {t("mechanicName")}
                    </Label>
                    <Input
                      id={`${mec.id}-name`}
                      value={mec.name}
                      onChange={(e) =>
                        handleEditMechanicChange(mec.id, "name", e.target.value)
                      }
                      className="h-11 rounded-full border-0 bg-paper-2 text-ink"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <Label
                      htmlFor={`${mec.id}-interval`}
                      className="mb-1 block text-xs text-ink-2"
                    >
                      {t("interval")}
                    </Label>
                    <Input
                      id={`${mec.id}-interval`}
                      type="number"
                      value={mec.intervalSeconds}
                      onChange={(e) =>
                        handleEditMechanicChange(
                          mec.id,
                          "intervalSeconds",
                          Number.parseInt(e.target.value, 10) || 0,
                        )
                      }
                      className="h-11 rounded-full border-0 bg-paper-2 text-ink"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <Label
                      htmlFor={`${mec.id}-voice`}
                      className="mb-1 block text-xs text-ink-2"
                    >
                      {t("voiceAlert")}
                    </Label>
                    <Input
                      id={`${mec.id}-voice`}
                      value={mec.voiceAlert}
                      onChange={(e) =>
                        handleEditMechanicChange(
                          mec.id,
                          "voiceAlert",
                          e.target.value,
                        )
                      }
                      className="h-11 rounded-full border-0 bg-paper-2 text-ink"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <Label
                      htmlFor={`${mec.id}-pre`}
                      className="mb-1 block text-xs text-ink-2"
                    >
                      {t("preAlert")}
                    </Label>
                    <Input
                      id={`${mec.id}-pre`}
                      type="number"
                      value={mec.preAlertSeconds}
                      onChange={(e) =>
                        handleEditMechanicChange(
                          mec.id,
                          "preAlertSeconds",
                          Number.parseInt(e.target.value, 10) || 0,
                        )
                      }
                      className="h-11 rounded-full border-0 bg-paper-2 text-ink"
                    />
                  </div>
                  <div className="flex justify-center md:col-span-1">
                    <button
                      type="button"
                      aria-label={t("removeMechanicNamed", { name: mec.name })}
                      onClick={() => handleRemoveEditMechanic(mec.id)}
                      className="press size-11 rounded-full text-ink-2 hover:bg-paper-2 hover:text-ink"
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={handleAddEditMechanic}
                className="press flex h-11 w-full items-center justify-center rounded-full border-[1.5px] border-dashed border-ink-4 text-sm text-ink-2 hover:text-ink"
              >
                + {t("addMechanic")}
              </button>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditMechanics(room.mechanics);
                  setIsSettingsOpen(false);
                }}
                className={`${pillButton} h-11 bg-paper-3 px-5 text-ink`}
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                onClick={saveLiveMechanics}
                className={`${pillButton} h-11 bg-brand px-5 font-semibold text-[#0d0e10]`}
              >
                {t("save")}
              </button>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}
