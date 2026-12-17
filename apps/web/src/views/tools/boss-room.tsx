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
import {
  type BossMechanicProjection,
  type BossRoomParticipantProjection,
  type BossRoomProjection,
  bossMechanicsSchema,
  bossRoomElapsedMs,
  dueMechanicAlert,
  MECHANIC_MAX_INTERVAL_SECONDS,
  PARTICIPANT_HEARTBEAT_MS,
} from "@/domains/boss-room";
import { track } from "@/lib/analytics";
import { ROOM_JOIN_VIA_KEY } from "@/lib/room-join-via";
import { useGetUserCharacters } from "@/queries/user-data.query";

const MECHANIC_COLORS = ["#FF8FC4", "#8C8DFF", "#F6D365"] as const;
const PERSON_COLORS = ["#FFD25E", "#8C8DFF", "#6BE3A2", "#FFA676", "#FF8FC4"];

type Participant = BossRoomParticipantProjection;
/** Number inputs hold NaN while empty; validation happens on save. */
type Mechanic = BossMechanicProjection;
type RoomState = BossRoomProjection;

/** This tab's seat in the room: the id is public, the token is its secret. */
interface Seat {
  id: string;
  token: string;
}

function seatKey(inviteCode: string) {
  return `rise-room-participant-${inviteCode}`;
}

function loadSeat(inviteCode: string): Seat | null {
  try {
    const stored = JSON.parse(
      sessionStorage.getItem(seatKey(inviteCode)) ?? "null",
    );
    return typeof stored?.id === "string" && typeof stored?.token === "string"
      ? stored
      : null;
  } catch {
    return null;
  }
}

function storeSeat(inviteCode: string, seat: Seat | null) {
  try {
    if (seat) sessionStorage.setItem(seatKey(inviteCode), JSON.stringify(seat));
    else sessionStorage.removeItem(seatKey(inviteCode));
  } catch {
    // Storage blocked: the seat lives for this page only.
  }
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
  const [seat, setSeat] = useState<Seat | null>(null);
  const participantId = seat?.id ?? null;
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
  // Server clock minus this browser's clock, so every companion computes the
  // same combat time even when their system clocks disagree.
  const clockOffsetRef = useRef(0);
  const versionRef = useRef(initialRoom.version);

  /**
   * Applies a room projection unless a newer version is already shown, so
   * events that arrive out of order (action response vs stream) never roll
   * the room back. `receivedAt` is this browser's time when serverNow was
   * produced, used to refresh the clock offset.
   */
  const applyRoom = useCallback(
    (
      next: RoomState,
      receivedAt: number,
      kind: "sync" | "update" | "action",
    ) => {
      clockOffsetRef.current = next.serverNow - receivedAt;
      const isNewer = next.version > versionRef.current;
      if (
        !isNewer &&
        !(kind === "sync" && next.version === versionRef.current)
      ) {
        return;
      }
      versionRef.current = next.version;
      setRoom(next);
      setEditMechanics(next.mechanics);
      if (kind === "update" && isNewer) toast.info(t("roomUpdated"));
    },
    [t],
  );

  useEffect(() => {
    // First guess from the server render; the stream's sync refines it.
    clockOffsetRef.current = initialRoom.serverNow - Date.now();
  }, [initialRoom.serverNow]);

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

  // Real-time sync. The server closes each stream after ~50s and the browser
  // reconnects on its own (sending Last-Event-ID). EventSource gives up on
  // error responses such as 429, so those reconnect here with a backoff.
  useEffect(() => {
    let source: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let failures = 0;

    const connect = () => {
      source = new EventSource(`/api/rooms/${inviteCode}/events`);

      source.addEventListener("room-sync", (event: MessageEvent) => {
        failures = 0;
        applyRoom(JSON.parse(event.data), Date.now(), "sync");
      });

      source.addEventListener("room-update", (event: MessageEvent) => {
        applyRoom(JSON.parse(event.data), Date.now(), "update");
      });

      source.addEventListener("room-presence", (event: MessageEvent) => {
        setParticipants(JSON.parse(event.data));
      });

      source.addEventListener("room-closed", () => {
        stopped = true;
        source?.close();
        toast.error(t("roomClosed"));
      });

      source.onerror = () => {
        if (stopped || source?.readyState !== EventSource.CLOSED) return;
        failures++;
        retryTimer = setTimeout(
          connect,
          Math.min(30_000, 1000 * 2 ** failures),
        );
      };
    };

    connect();
    return () => {
      stopped = true;
      clearTimeout(retryTimer);
      source?.close();
    };
  }, [inviteCode, applyRoom, t]);

  // High-precision clock countdown loop
  useEffect(() => {
    // Stop any existing intervals
    if (timerRef.current) clearInterval(timerRef.current);

    const updateClock = () => {
      setElapsed(bossRoomElapsedMs(room, Date.now() + clockOffsetRef.current));
      // Reset spoken states when idle
      if (room.status === "IDLE") lastSpokenRef.current = {};
    };

    updateClock(); // Run once immediately

    timerRef.current = setInterval(updateClock, 100);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [room]);

  // Tell the room who this is and whether the voice alerts are on. Joining
  // returns a secret token: only this tab can update or remove its seat.
  const displayName = myCharacters?.[0]?.name ?? "";
  const voiceOn = audioUnlocked && audioEnabled;
  const presenceRef = useRef({ name: displayName, audio: voiceOn });
  const seatRef = useRef<Seat | null>(null);
  useEffect(() => {
    presenceRef.current = { name: displayName, audio: voiceOn };
  }, [displayName, voiceOn]);

  const joinRoom = useCallback(async () => {
    const response = await fetch(`/api/rooms/${inviteCode}/presence`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(presenceRef.current),
    });
    if (!response.ok) return null;
    const data = await response.json();
    const next: Seat = { id: data.participantId, token: data.participantToken };
    storeSeat(inviteCode, next);
    return next;
  }, [inviteCode]);

  useEffect(() => {
    let cancelled = false;
    const stored = loadSeat(inviteCode);
    if (stored) setSeat(stored);
    else
      joinRoom()
        .then((next) => {
          if (!cancelled && next) {
            setSeat(next);
            // The host's own seat is not a join, and the room page opened by
            // typing a code remembers that in the session.
            if (!localStorage.getItem(`rise-host-${inviteCode}`)) {
              let via: "code" | "invite_link" = "invite_link";
              try {
                if (sessionStorage.getItem(ROOM_JOIN_VIA_KEY) === "code") {
                  via = "code";
                }
                sessionStorage.removeItem(ROOM_JOIN_VIA_KEY);
              } catch {
                // Storage blocked: counted as an invite link.
              }
              track("boss_room_joined", { via });
            }
          }
        })
        .catch(() => {});

    const leave = () => {
      const current = seatRef.current;
      if (!current) return;
      storeSeat(inviteCode, null);
      fetch(`/api/rooms/${inviteCode}/presence`, {
        method: "DELETE",
        headers: { "x-participant-token": current.token },
        keepalive: true,
      }).catch(() => {});
    };
    window.addEventListener("pagehide", leave);
    return () => {
      cancelled = true;
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, [inviteCode, joinRoom]);

  useEffect(() => {
    seatRef.current = seat;
    if (!seat) return;
    let cancelled = false;

    const heartbeat = async () => {
      const response = await fetch(`/api/rooms/${inviteCode}/presence`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-participant-token": seat.token,
        },
        body: JSON.stringify({ name: displayName, audio: voiceOn }),
      }).catch(() => null);
      // Expired or cleaned up while the tab slept: take a new seat.
      if (response?.status === 404 && !cancelled) {
        storeSeat(inviteCode, null);
        const next = await joinRoom().catch(() => null);
        if (!cancelled) setSeat(next);
      }
    };

    heartbeat();
    const interval = setInterval(heartbeat, PARTICIPANT_HEARTBEAT_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [seat, inviteCode, joinRoom, displayName, voiceOn]);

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
      // Trigger TTS at the pre-alert mark, once per alert index
      const alertIndex = dueMechanicAlert(mec, elapsed);
      if (alertIndex !== null && lastSpokenRef.current[mec.id] !== alertIndex) {
        lastSpokenRef.current[mec.id] = alertIndex;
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

  // Host Actions Post handler. Applies the returned room right away; the
  // stream's event for the same version is then ignored.
  const sendRoomAction = async (
    action: string,
    updatedMechanics?: unknown[],
  ): Promise<boolean> => {
    if (!isHost || !hostToken) return false;

    try {
      const sentAt = Date.now();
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
      const data = await response.json();
      // serverNow was produced about halfway through the round trip.
      applyRoom(data.room, (sentAt + Date.now()) / 2, "action");
      return true;
    } catch (err) {
      console.error(err);
      toast.error(t("syncError"));
      return false;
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
    const parsed = bossMechanicsSchema.safeParse(editMechanics);
    if (!parsed.success) {
      toast.error(
        t("invalidMechanics", { max: MECHANIC_MAX_INTERVAL_SECONDS }),
      );
      return;
    }
    if (!(await sendRoomAction("UPDATE_MECHANICS", parsed.data))) return;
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
                      min={1}
                      max={MECHANIC_MAX_INTERVAL_SECONDS}
                      step={1}
                      value={
                        Number.isNaN(mec.intervalSeconds)
                          ? ""
                          : mec.intervalSeconds
                      }
                      onChange={(e) =>
                        handleEditMechanicChange(
                          mec.id,
                          "intervalSeconds",
                          Number.parseInt(e.target.value, 10),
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
                      min={0}
                      max={Math.max(0, mec.intervalSeconds - 1)}
                      step={1}
                      value={
                        Number.isNaN(mec.preAlertSeconds)
                          ? ""
                          : mec.preAlertSeconds
                      }
                      onChange={(e) =>
                        handleEditMechanicChange(
                          mec.id,
                          "preAlertSeconds",
                          Number.parseInt(e.target.value, 10),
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
