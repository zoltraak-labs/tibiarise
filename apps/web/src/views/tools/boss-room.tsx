"use client";

import {
  MedalIcon as Award,
  ClockIcon as Clock,
  CopyIcon as Copy,
  PauseIcon as Pause,
  PlayIcon as Play,
  PlusIcon as Plus,
  ArrowCounterClockwiseIcon as RotateCcw,
  GearIcon as Settings,
  SparkleIcon as Sparkles,
  TrashIcon as Trash2,
  UsersIcon as Users,
  SpeakerHighIcon as Volume2,
  SpeakerXIcon as VolumeX,
} from "@phosphor-icons/react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@tibiarise/ui";
import { useParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { SharedBreadcrumb } from "@/components/shared/shared-breadcrumb";
import { validateBossMechanics } from "@/domains/boss-room";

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
  const _router = useRouter();
  const params = useParams();
  const t = useTranslations("BossRoom");
  const tBosses = useTranslations("bosses");
  const _locale = params?.locale || "pt";
  const inviteCode = initialRoom.inviteCode;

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
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<
    "connected" | "reconnecting"
  >("connected");

  // Refs for precise time loops
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const lastSpokenRef = useRef<Record<string, number>>({});
  const connectionInterruptedRef = useRef(false);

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
    const eventSource = new EventSource(`/api/rooms/${inviteCode}/events`);

    eventSource.addEventListener("room-sync", (event: any) => {
      const data = JSON.parse(event.data);
      setRoom(data);
      setEditMechanics(data.mechanics);
    });

    eventSource.addEventListener("room-update", (event: any) => {
      const data = JSON.parse(event.data);
      setRoom(data);
      setEditMechanics(data.mechanics);
      toast.info(`Sala atualizada pelo Líder! Status: ${data.status}`);
    });

    eventSource.onopen = () => {
      setConnectionStatus("connected");
      if (connectionInterruptedRef.current) {
        toast.success("Conexão com a sala restabelecida.");
        connectionInterruptedRef.current = false;
      }
    };

    eventSource.onerror = (err) => {
      console.error("SSE connection error, attempting reconnect...", err);
      setConnectionStatus("reconnecting");
      if (!connectionInterruptedRef.current) {
        toast.error(
          "A sincronização foi interrompida. Tentando reconectar automaticamente.",
        );
        connectionInterruptedRef.current = true;
      }
    };

    return () => {
      eventSource.close();
    };
  }, [inviteCode]);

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
    if (!isHost || !hostToken) {
      toast.error("Apenas o líder da sala pode executar esta ação.");
      return false;
    }

    setPendingAction(action);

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
        throw new Error("Falha ao propagar comando de sincronização.");
      }
      return true;
    } catch (err) {
      console.error(err);
      toast.error("Erro de sincronização com o servidor.");
      return false;
    } finally {
      setPendingAction(null);
    }
  };

  const formatStopwatch = (ms: number) => {
    const totalSecs = Math.floor(ms / 1000);
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // Copy Invite Code / Share Link
  const copyInvite = async () => {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Link da sala copiado! Compartilhe com seu time.");
    } catch {
      toast.error(
        "Não foi possível copiar o link. Copie o endereço pela barra do navegador.",
      );
    }
  };

  // Live Mechanics adjustments dialog handlers
  const handleAddEditMechanic = () => {
    setEditMechanics([
      ...editMechanics,
      {
        id: Math.random().toString(36).substring(2),
        name: `Nova Mecânica`,
        intervalSeconds: 60,
        voiceAlert: "Aviso de voz em cinco segundos",
        preAlertSeconds: 5,
      },
    ]);
  };

  const handleRemoveEditMechanic = (id: string) => {
    if (editMechanics.length <= 1) {
      toast.error("O boss deve conter pelo menos uma mecânica.");
      return;
    }
    setEditMechanics(editMechanics.filter((m) => m.id !== id));
  };

  const handleEditMechanicChange = (id: string, field: string, value: any) => {
    setEditMechanics(
      editMechanics.map((m) => (m.id === id ? { ...m, [field]: value } : m)),
    );
  };

  const saveLiveMechanics = async () => {
    if (validateBossMechanics(editMechanics)) {
      toast.error(
        "Revise as mecânicas: use nomes e alertas preenchidos, intervalos positivos e pré-alertas menores que o intervalo.",
      );
      return;
    }

    const saved = await sendRoomAction("UPDATE_MECHANICS", editMechanics);
    if (saved) {
      setIsSettingsOpen(false);
      toast.success("Mecânicas da sala atualizadas com sucesso!");
    }
  };

  const handleSettingsOpenChange = (open: boolean) => {
    if (!open && pendingAction === null) {
      setEditMechanics(room.mechanics);
    }
    setIsSettingsOpen(open);
  };

  return (
    <div className="relative mx-auto w-full px-4 pb-28 pt-8 sm:px-6 lg:px-8 lg:pb-8">
      <SharedBreadcrumb
        className="mb-3"
        items={[
          { label: "Boss Companion", href: "/tools/boss-companion" },
          { label: translateText(room.bossName) },
        ]}
      />

      {/* Header */}
      <div className="pb-6 mb-6 border-b border-border">
        <h1 className="text-[30px] font-medium tracking-[-0.03em] text-ink leading-tight mb-1">
          {translateText(room.bossName)}
        </h1>
        <p className="font-mono text-[12px] text-ink-3">
          Sala de Batalha de Boss Sincronizada
        </p>
        <p
          className={`mt-2 font-mono text-[11px] ${
            connectionStatus === "connected" ? "text-sage" : "text-terra"
          }`}
          aria-live="polite"
        >
          {connectionStatus === "connected"
            ? "Sincronização ao vivo conectada"
            : "Reconectando à sincronização ao vivo…"}
        </p>
      </div>

      {/* Browser Speech Unlock Banner */}
      {!audioUnlocked && (
        <div className="mt-8 p-4 rounded-md border border-border bg-paper-2 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-pill bg-paper-3 flex items-center justify-center text-ink">
              <Volume2 className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-medium text-ink text-sm">
                {t.has("title") ? t("title") : "Voice Alerts Muted"}
              </h4>
              <p className="text-xs text-ink-3">
                {t.has("interactWarning")
                  ? t("interactWarning")
                  : "Browsers require you to interact with the page before playing spoken audio alerts."}
              </p>
            </div>
          </div>
          <Button
            onClick={unlockAudio}
            className="bg-sage hover:bg-sage-dark text-paper font-medium px-6 rounded-md"
          >
            {t("button")}
          </Button>
        </div>
      )}

      {/* Main room title */}
      <div className="mt-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        {/* ROOM CORE STATUS & STOPWATCH (4 cols) */}
        <div className="md:col-span-4 space-y-6">
          <div className="p-6 rounded-md border border-border bg-paper-2 text-center space-y-6">
            <div>
              <span className="px-2 py-0.5 rounded-sm bg-paper-3 border border-border text-[10px] font-medium text-ink-3 uppercase tracking-widest">
                SALA DE BATALHA
              </span>
              <h2 className="text-xl font-medium text-ink mt-1.5">
                {translateText(room.bossName)}
              </h2>
            </div>

            {/* Glowing Digital Chronometer */}
            <div className="py-8 rounded-md bg-paper-3 border border-border relative overflow-hidden group">
              <div className="absolute top-2 right-2 flex items-center gap-1.5 px-2 py-0.5 rounded-sm bg-paper-2 border border-border text-[9px] text-ink-3">
                <Clock className="w-2.5 h-2.5" /> CRONÔMETRO
              </div>

              <span className="text-5xl font-medium font-mono tracking-widest text-ink">
                {formatStopwatch(elapsed)}
              </span>

              <div className="mt-4 flex items-center justify-center gap-2">
                <span
                  className={`h-2 w-2 rounded-pill ${
                    room.status === "RUNNING"
                      ? "bg-sage animate-ping"
                      : room.status === "PAUSED"
                        ? "bg-terra"
                        : "bg-ink-4"
                  }`}
                />
                <span className="text-[10px] font-medium tracking-wider text-ink-3 uppercase">
                  {room.status === "RUNNING"
                    ? "Batalha Ativa"
                    : room.status === "PAUSED"
                      ? "Pausado"
                      : "Aguardando Início"}
                </span>
              </div>
            </div>

            {/* Sharing Block */}
            <div className="p-4 rounded-md border border-border bg-paper-3 flex items-center justify-between gap-3">
              <div className="text-left">
                <span className="text-[9px] text-ink-3 uppercase block font-medium">
                  CÓDIGO DE ACESSO
                </span>
                <span className="text-sm font-medium text-ink font-mono">
                  {inviteCode}
                </span>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={copyInvite}
                className="h-11 gap-1.5 rounded-md border-border text-xs text-ink hover:bg-paper-4"
              >
                Copiar Link <Copy className="w-3 h-3" />
              </Button>
            </div>

            {/* Host Dashboard Controllers */}
            {isHost ? (
              <div className="space-y-3 pt-2">
                <div className="flex items-center gap-1.5 px-2 text-[10px] text-sage font-medium uppercase tracking-wider justify-center">
                  <Award className="w-3.5 h-3.5" /> Painel de Controle do Líder
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {room.status !== "RUNNING" ? (
                    <Button
                      onClick={() => sendRoomAction("START")}
                      disabled={pendingAction !== null}
                      className="bg-sage hover:bg-sage-dark text-paper font-medium col-span-2 gap-2 h-11 rounded-md"
                    >
                      <Play className="w-4 h-4 fill-current" /> Iniciar Combate
                    </Button>
                  ) : (
                    <Button
                      onClick={() => sendRoomAction("PAUSE")}
                      disabled={pendingAction !== null}
                      className="bg-terra hover:bg-terra-light text-paper font-medium col-span-2 gap-2 h-11 rounded-md"
                    >
                      <Pause className="w-4 h-4 fill-current" /> Pausar Combate
                    </Button>
                  )}

                  <Button
                    variant="outline"
                    onClick={() => sendRoomAction("RESET")}
                    disabled={pendingAction !== null}
                    className="border-border hover:bg-paper-3 text-ink gap-1.5 h-10 rounded-md"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reiniciar
                  </Button>

                  <Button
                    variant="outline"
                    onClick={() => setIsSettingsOpen(true)}
                    className="border-border hover:bg-paper-3 text-ink gap-1.5 h-10 rounded-md"
                  >
                    <Settings className="w-3.5 h-3.5" /> Ajustar Tempos
                  </Button>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-md border border-border bg-paper-3 text-xs text-ink-3 flex items-center justify-center gap-2">
                <Users className="w-4 h-4 text-sage" /> Aguardando sincronização
                do líder...
              </div>
            )}
          </div>

          {/* Individual Client TTS Config sliders */}
          <div className="p-6 rounded-md border border-border bg-paper-2 space-y-4">
            <h3 className="font-medium text-ink text-sm flex items-center justify-between">
              <span>🔊 Configurações da Sua Voz</span>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setAudioEnabled(!audioEnabled)}
                aria-label={
                  audioEnabled
                    ? "Desativar alertas de voz"
                    : "Ativar alertas de voz"
                }
                aria-pressed={audioEnabled}
                className={`h-11 w-11 rounded-md ${audioEnabled ? "text-sage" : "text-ink-3"}`}
              >
                {audioEnabled ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
              </Button>
            </h3>

            <div className="space-y-3.5">
              <div>
                <div className="flex justify-between text-xs text-ink-3 mb-1">
                  <span>Volume da Voz ({Math.round(speechVolume * 100)}%)</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={speechVolume}
                  onChange={(e) => setSpeechVolume(parseFloat(e.target.value))}
                  className="w-full h-1 bg-paper-3 rounded-pill appearance-none cursor-pointer accent-sage"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-ink-3 mb-1">
                  <span>Velocidade ({speechRate}x)</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="2"
                  step="0.1"
                  value={speechRate}
                  onChange={(e) => setSpeechRate(parseFloat(e.target.value))}
                  className="w-full h-1 bg-paper-3 rounded-pill appearance-none cursor-pointer accent-sage"
                />
              </div>

              <div>
                <Label className="text-[10px] text-ink-3 uppercase block mb-1">
                  Sintetizador de Voz
                </Label>
                <Select
                  value={selectedVoiceName}
                  onValueChange={setSelectedVoiceName}
                >
                  <SelectTrigger className="h-11 w-full rounded-md border border-border bg-paper-3 px-2 text-base text-ink outline-none focus:border-sage sm:text-sm">
                    <SelectValue placeholder="Select voice" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableVoices.map((voice, i) => (
                      <SelectItem key={i} value={voice.name}>
                        {voice.name} ({voice.lang})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </div>

        {/* TIMERS VISUAL DECKS - DYNAMIC RING METERS (8 cols) */}
        <div className="md:col-span-8 space-y-6">
          <div className="p-6 rounded-md border border-border bg-paper-2">
            <h2 className="text-xl font-medium text-ink mb-6 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-sage" /> Mecânicas Ativas
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {room.mechanics.map((mec) => {
                const intervalSeconds = Math.max(1, mec.intervalSeconds);
                const intervalMs = intervalSeconds * 1000;
                const currentCycle = Math.floor(elapsed / intervalMs);
                const nextTrigger = (currentCycle + 1) * intervalMs;
                const remainingMs = nextTrigger - elapsed;
                const remainingSec = Math.max(0, Math.ceil(remainingMs / 1000));

                // Progress calculations for circles
                const progressFraction = remainingMs / intervalMs;
                const progressPercentage = Math.max(
                  0,
                  Math.min(100, progressFraction * 100),
                );

                const isWarning = remainingSec <= mec.preAlertSeconds;

                return (
                  <div
                    key={mec.id}
                    className={`p-5 rounded-md border transition-all duration-300 relative overflow-hidden flex items-center justify-between ${
                      isWarning && room.status === "RUNNING"
                        ? "border-terra/40 bg-terra-light/10 animate-pulse"
                        : "border-border bg-paper-3"
                    }`}
                  >
                    <div className="space-y-2 max-w-[70%]">
                      <h3 className="font-medium text-ink text-base leading-snug">
                        {translateText(mec.name)}
                      </h3>
                      <div className="flex flex-col gap-1">
                        <span className="text-xs text-ink-3 flex items-center gap-1">
                          Ciclo: {intervalSeconds}s
                        </span>
                        <span className="text-[10px] text-ink-3 italic flex items-center gap-1.5 h-6">
                          <Volume2 className="w-3.5 h-3.5 text-sage" /> &quot;
                          {mec.voiceAlert}&quot;
                        </span>
                      </div>
                    </div>

                    {/* Circular dial meter countdown */}
                    <div className="relative h-20 w-20 flex items-center justify-center">
                      <svg className="absolute transform -rotate-90 w-full h-full">
                        <circle
                          cx="40"
                          cy="40"
                          r="34"
                          stroke="var(--border)"
                          strokeWidth="6"
                          fill="transparent"
                        />
                        <circle
                          cx="40"
                          cy="40"
                          r="34"
                          stroke={
                            isWarning && room.status === "RUNNING"
                              ? "var(--terra)"
                              : "var(--sage)"
                          }
                          strokeWidth="6"
                          fill="transparent"
                          strokeDasharray={2 * Math.PI * 34}
                          strokeDashoffset={
                            2 * Math.PI * 34 * (1 - progressPercentage / 100)
                          }
                          className="transition-all duration-100 ease-linear"
                        />
                      </svg>

                      <div className="flex flex-col items-center">
                        <span
                          className={`text-xl font-medium font-mono leading-none ${
                            isWarning && room.status === "RUNNING"
                              ? "text-terra"
                              : "text-ink"
                          }`}
                        >
                          {remainingSec}
                        </span>
                        <span className="text-[8px] text-ink-3 font-medium uppercase mt-0.5">
                          SEGUNDOS
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <Dialog open={isSettingsOpen} onOpenChange={handleSettingsOpenChange}>
        <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto bg-paper-2 p-5 sm:p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-medium text-ink">
              Ajustar tempos das mecânicas
            </DialogTitle>
            <DialogDescription className="text-sm leading-relaxed text-ink-3">
              Ajuste os intervalos e alertas. As mudanças só serão aplicadas a
              todos na sala depois que a sincronização for confirmada.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {editMechanics.map((mec) => {
              const fieldId = `mechanic-${mec.id}`;
              return (
                <fieldset
                  key={mec.id}
                  className="grid grid-cols-1 items-end gap-3 rounded-md border border-border bg-paper-3 p-4 md:grid-cols-12"
                >
                  <legend className="sr-only">{mec.name}</legend>
                  <div className="md:col-span-4">
                    <Label
                      htmlFor={`${fieldId}-name`}
                      className="mb-1 block text-[11px] text-ink-3"
                    >
                      Mecânica
                    </Label>
                    <Input
                      id={`${fieldId}-name`}
                      placeholder="Ex.: Pisar nos pisos"
                      value={mec.name}
                      onChange={(e) =>
                        handleEditMechanicChange(mec.id, "name", e.target.value)
                      }
                      className="h-11 rounded-sm border-border bg-paper text-base text-ink sm:text-sm"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <Label
                      htmlFor={`${fieldId}-interval`}
                      className="mb-1 block text-[11px] text-ink-3"
                    >
                      Intervalo (seg.)
                    </Label>
                    <Input
                      id={`${fieldId}-interval`}
                      type="number"
                      min={1}
                      placeholder="60"
                      value={mec.intervalSeconds}
                      onChange={(e) =>
                        handleEditMechanicChange(
                          mec.id,
                          "intervalSeconds",
                          parseInt(e.target.value, 10) || 0,
                        )
                      }
                      className="h-11 rounded-sm border-border bg-paper text-base text-ink sm:text-sm"
                    />
                  </div>
                  <div className="md:col-span-4">
                    <Label
                      htmlFor={`${fieldId}-voice`}
                      className="mb-1 block text-[11px] text-ink-3"
                    >
                      Alerta falado
                    </Label>
                    <Input
                      id={`${fieldId}-voice`}
                      placeholder="Ex.: Pisos em cinco segundos"
                      value={mec.voiceAlert}
                      onChange={(e) =>
                        handleEditMechanicChange(
                          mec.id,
                          "voiceAlert",
                          e.target.value,
                        )
                      }
                      className="h-11 rounded-sm border-border bg-paper text-base text-ink sm:text-sm"
                    />
                  </div>
                  <div className="md:col-span-1">
                    <Label
                      htmlFor={`${fieldId}-pre-alert`}
                      className="mb-1 block text-[11px] text-ink-3"
                    >
                      Pré (seg.)
                    </Label>
                    <Input
                      id={`${fieldId}-pre-alert`}
                      type="number"
                      min={0}
                      placeholder="5"
                      value={mec.preAlertSeconds}
                      onChange={(e) =>
                        handleEditMechanicChange(
                          mec.id,
                          "preAlertSeconds",
                          parseInt(e.target.value, 10) || 0,
                        )
                      }
                      className="h-11 rounded-sm border-border bg-paper text-base text-ink sm:text-sm"
                    />
                  </div>
                  <div className="flex justify-end md:col-span-1 md:justify-center">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemoveEditMechanic(mec.id)}
                      aria-label={`Remover mecânica ${mec.name}`}
                      className="h-11 w-11 rounded-md text-ink-3 hover:bg-paper-4 hover:text-terra"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </fieldset>
              );
            })}

            <Button
              type="button"
              variant="outline"
              onClick={handleAddEditMechanic}
              className="min-h-11 w-full gap-1.5 rounded-md border-dashed border-border text-sm text-ink hover:bg-paper-3"
            >
              <Plus className="h-4 w-4" /> Adicionar mecânica
            </Button>
          </div>

          <DialogFooter className="gap-2 border-t border-border pt-4 sm:gap-3">
            <Button
              variant="ghost"
              onClick={() => handleSettingsOpenChange(false)}
              disabled={pendingAction !== null}
              className="min-h-11 rounded-md text-ink-2 hover:bg-paper-3"
            >
              Cancelar
            </Button>
            <Button
              onClick={saveLiveMechanics}
              disabled={pendingAction !== null}
              className="min-h-11 rounded-md bg-sage text-paper hover:bg-sage-dark"
            >
              {pendingAction === "UPDATE_MECHANICS"
                ? "Sincronizando…"
                : "Salvar e sincronizar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
