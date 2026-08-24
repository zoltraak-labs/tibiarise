"use client";

import {
  ArrowRightIcon as ArrowRight,
  PlusIcon as Plus,
  TrashIcon as Trash2,
  UsersIcon as Users,
} from "@phosphor-icons/react";
import { Button, Input, Label } from "@tibiarise/ui";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { SharedBreadcrumb } from "@/components/shared/shared-breadcrumb";
import type { PREDEFINED_BOSSES } from "@/data/boss-templates";
import { validateBossMechanics } from "@/domains/boss-room";
import { useRouter } from "@/i18n/routing";

export default function BossCompanionView() {
  const router = useRouter();
  const params = useParams();
  const locale = params?.locale || "pt";

  const t = useTranslations();
  const tRoom = useTranslations("BossRoom");
  const [loading, setLoading] = useState(false);

  // Custom Boss States
  const [bossName, setBossName] = useState("");
  const [customMechanics, setCustomMechanics] = useState<
    Array<{
      name: string;
      intervalSeconds: number;
      voiceAlert: string;
      preAlertSeconds?: number;
    }>
  >([
    {
      name: "Mecânica 1",
      intervalSeconds: 60,
      voiceAlert: "Mecânica um em cinco segundos!",
      preAlertSeconds: 5,
    },
  ]);
  const [_selectedBossId, setSelectedBossId] = useState<string | null>(null);

  // Join State
  const [joinCode, setJoinCode] = useState("");

  const _handleSelectBossTemplate = (boss: (typeof PREDEFINED_BOSSES)[0]) => {
    setSelectedBossId(boss.id);
    setBossName(boss.name);
    setCustomMechanics(
      boss.mechanics.map((m) => ({
        name: m.name,
        intervalSeconds: m.intervalSeconds,
        voiceAlert: m.voiceAlert,
        preAlertSeconds: m.preAlertSeconds,
      })),
    );
    const translatedName = t(boss.name);
    toast.success(tRoom("templateLoaded", { bossName: translatedName }));
  };

  const handleAddMechanic = () => {
    setSelectedBossId(null);
    const num = customMechanics.length + 1;
    const defaultName =
      locale === "en"
        ? `Mechanic ${num}`
        : locale === "es"
          ? `Mecánica ${num}`
          : `Mecânica ${num}`;
    const defaultVoiceAlert =
      locale === "en"
        ? "New mechanic in five seconds!"
        : locale === "es"
          ? "¡Nueva mecánica en cinco segundos!"
          : "Nova mecânica em cinco segundos!";

    setCustomMechanics([
      ...customMechanics,
      {
        name: defaultName,
        intervalSeconds: 60,
        voiceAlert: defaultVoiceAlert,
      },
    ]);
  };

  const handleRemoveMechanic = (index: number) => {
    if (customMechanics.length <= 1) {
      toast.error("O boss deve conter pelo menos uma mecânica.");
      return;
    }
    setSelectedBossId(null);
    setCustomMechanics(customMechanics.filter((_, i) => i !== index));
  };

  const handleMechanicChange = (index: number, field: string, value: any) => {
    setSelectedBossId(null);
    const updated = [...customMechanics];
    updated[index] = { ...updated[index], [field]: value };
    setCustomMechanics(updated);
  };

  const handleCreateRoom = async () => {
    if (loading) return;
    setLoading(true);
    try {
      if (!bossName.trim()) {
        toast.error("Por favor, digite o nome do Boss personalizado.");
        setLoading(false);
        return;
      }
      if (validateBossMechanics(customMechanics)) {
        toast.error(
          "Revise as mecânicas: preencha nome e alerta, e use intervalos positivos maiores que o pré-alerta.",
        );
        setLoading(false);
        return;
      }
      const payload = {
        bossName,
        mechanics: customMechanics,
      };

      const response = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error("Erro de conexão ao criar sala.");
      }

      const data = await response.json();

      // Save Host Token locally so this browser is recognized as the Host
      localStorage.setItem(`rise-host-${data.inviteCode}`, data.hostToken);

      toast.success("Sala criada com sucesso! Redirecionando...");
      router.push(`/tools/boss-companion/${data.inviteCode}`);
    } catch (error) {
      console.error(error);
      toast.error("Ocorreu um erro ao criar a sala de boss.");
    } finally {
      setLoading(false);
    }
  };

  const handleJoinRoom = () => {
    if (!joinCode.trim()) {
      toast.error("Por favor, digite um código de sala válido.");
      return;
    }
    const cleanCode = joinCode.trim().toUpperCase();
    router.push(`/tools/boss-companion/${cleanCode}`);
  };

  return (
    <div className="w-full mx-auto px-4 py-8 relative">
      <SharedBreadcrumb
        className="mb-3"
        items={[{ label: t("BossCompanionPage.title") }]}
      />

      {/* Header */}
      <div className="pb-6 mb-6 border-b border-border">
        <h1 className="text-[30px] font-medium tracking-[-0.03em] text-ink leading-tight mb-1">
          {t("BossCompanionPage.title")}
        </h1>
        <p className="font-mono text-[12px] text-ink-3">
          {t("BossCompanionPage.subtitle")}
        </p>
      </div>

      <section
        className="mb-8 space-y-4"
        aria-labelledby="boss-companion-answer"
      >
        <h2 id="boss-companion-answer" className="text-xl font-medium text-ink">
          {t("BossCompanionPage.answerTitle")}
        </h2>
        <p className="text-sm leading-relaxed text-ink-2">
          {t("BossCompanionPage.answer")}
        </p>
        <div className="grid gap-4 md:grid-cols-2 text-sm">
          {(
            [
              "how",
              "alerts",
              "bosses",
              "example",
              "limitations",
              "source",
            ] as const
          ).map((key) => (
            <div
              key={key}
              className="rounded-md border border-border bg-paper-2 p-4"
            >
              <h3 className="font-medium text-ink mb-1">
                {t(`BossCompanionPage.content.${key}.title`)}
              </h3>
              <p className="text-ink-3 leading-relaxed">
                {t(`BossCompanionPage.content.${key}.description`)}
              </p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN: Custom Boss Creator (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Standalone Custom Boss Creator */}
          <div className="p-6 rounded-md border border-border bg-paper-2">
            <h2 className="text-xl font-medium text-ink mb-2 flex items-center gap-2">
              <Plus className="w-5 h-5 text-sage" /> Criar Boss Personalizado
            </h2>
            <p className="text-sm text-ink-3 mb-6">
              Configure mecânicas únicas com tempos sob medida para qualquer
              boss de quest ou evento especial.
            </p>

            <div className="space-y-4">
              {/* Predefined Boss Selector Grid — hidden for now */}
              {/*
              <div className="space-y-3 pb-2">
                <div className="flex flex-col gap-1">
                  <Label className="text-ink-2 font-medium text-sm">
                    {tRoom("templatesLabel")}
                  </Label>
                  <span className="text-xs text-ink-3">
                    {tRoom("templatesSubtitle")}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {PREDEFINED_BOSSES.map((boss) => {
                    const isSelected = selectedBossId === boss.id;
                    return (
                      <button
                        key={boss.id}
                        type="button"
                        onClick={() => handleSelectBossTemplate(boss)}
                        className={`relative flex flex-col text-left p-3.5 rounded-md border transition-all duration-200 group ${
                          isSelected
                            ? "border-sage bg-sage-light"
                            : "border-border bg-paper-3 hover:border-ink-4 hover:bg-paper-4"
                        }`}
                      >
                        {isSelected && (
                          <div className="absolute top-2 right-2 w-1.5 h-1.5 rounded-pill bg-sage" />
                        )}

                        <span className="font-medium text-sm text-ink group-hover:text-sage transition-colors">
                          {t(boss.name)}
                        </span>
                        <span className="text-[10px] text-ink-3 mt-1 line-clamp-2 leading-tight">
                          {t(boss.description)}
                        </span>
                        <span className="text-[9px] font-medium text-sage mt-3 uppercase tracking-wider">
                          {boss.mechanics.length}{" "}
                          {locale === "pt"
                            ? "mecânicas"
                            : locale === "es"
                              ? "mecánicas"
                              : "mechanics"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
              */}

              <div>
                <Label htmlFor="bossName" className="text-ink-2 font-medium">
                  Nome do Boss
                </Label>
                <Input
                  id="bossName"
                  placeholder="Ex: King Zelos Personalizado, Ferumbras..."
                  value={
                    bossName?.startsWith("bosses.")
                      ? t(bossName)
                      : bossName || ""
                  }
                  onChange={(e) => {
                    setSelectedBossId(null);
                    setBossName(e.target.value);
                  }}
                  className="mt-1.5 min-h-11 bg-paper border-border focus:border-sage text-ink"
                />
              </div>

              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <Label className="text-ink-2 font-medium">
                    Mecânicas & Alertas de Voz
                  </Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddMechanic}
                    className="min-h-11 border-border hover:bg-paper-3 text-ink text-xs gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Adicionar
                  </Button>
                </div>

                {customMechanics.map((mec, index) => (
                  <div
                    key={index}
                    className="p-4 rounded-md border border-border bg-paper-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                  >
                    <div className="md:col-span-4">
                      <span className="text-[10px] text-ink-3 block mb-1">
                        MECÂNICA
                      </span>
                      <Input
                        placeholder="Ex: Pisar no piso"
                        value={
                          mec.name?.startsWith("bosses.")
                            ? t(mec.name)
                            : mec.name || ""
                        }
                        onChange={(e) =>
                          handleMechanicChange(index, "name", e.target.value)
                        }
                        className="min-h-11 bg-paper border-border text-xs text-ink"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <span className="text-[10px] text-ink-3 block mb-1">
                        INTERVALO (SEGUNDOS)
                      </span>
                      <Input
                        type="number"
                        min={1}
                        placeholder="60"
                        value={mec.intervalSeconds}
                        onChange={(e) =>
                          handleMechanicChange(
                            index,
                            "intervalSeconds",
                            parseInt(e.target.value, 10) || 0,
                          )
                        }
                        className="min-h-11 bg-paper border-border text-xs text-ink"
                      />
                    </div>
                    <div className="md:col-span-4">
                      <span className="text-[10px] text-ink-3 block mb-1">
                        TEXTO FALADO (VOZ)
                      </span>
                      <Input
                        placeholder="Ex: Pisos em cinco segundos"
                        value={
                          mec.voiceAlert?.startsWith("bosses.")
                            ? t(mec.voiceAlert)
                            : mec.voiceAlert || ""
                        }
                        onChange={(e) =>
                          handleMechanicChange(
                            index,
                            "voiceAlert",
                            e.target.value,
                          )
                        }
                        className="min-h-11 bg-paper border-border text-xs text-ink"
                      />
                    </div>
                    <div className="md:col-span-1 flex justify-center pb-0.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveMechanic(index)}
                        aria-label={`Remover mecânica ${index + 1}`}
                        className="h-11 w-11 text-ink-3 hover:text-terra hover:bg-paper-4"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-4 flex justify-end">
                <Button
                  onClick={handleCreateRoom}
                  disabled={loading}
                  className="min-h-11 bg-sage hover:bg-sage-dark text-paper font-medium gap-2"
                >
                  Criar Sala Personalizada <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Join Existing Room (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="p-6 rounded-md border border-border bg-paper-2">
            <h2 className="text-xl font-medium text-ink mb-2 flex items-center gap-2">
              <Users className="w-5 h-5 text-sage" /> Entrar em uma Sala Ativa
            </h2>
            <p className="text-sm text-ink-3 mb-6">
              Seu líder de time já abriu uma sala? Digite o código gerado abaixo
              para sincronizar seus timers e áudios instantaneamente.
            </p>

            <div className="space-y-4">
              <div>
                <Label htmlFor="joinCode" className="text-ink-2 font-medium">
                  Código da Sala
                </Label>
                <Input
                  id="joinCode"
                  placeholder="Ex: RISE-BOSSFIGHT"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  className="mt-1.5 bg-paper border-border focus:border-sage text-ink text-center font-medium tracking-widest text-lg uppercase h-12"
                />
              </div>

              <Button
                onClick={handleJoinRoom}
                className="w-full bg-sage hover:bg-sage-dark text-paper font-medium h-11"
              >
                Conectar e Entrar na Sala
              </Button>
            </div>
          </div>

          <div className="p-6 rounded-md border border-border bg-paper-2 text-center space-y-4">
            <h3 className="font-medium text-ink text-sm">💡 Como funciona?</h3>
            <div className="grid grid-cols-3 gap-3 text-left">
              <div className="p-3 rounded-md bg-paper-3 border border-border">
                <span className="text-sage font-medium text-lg block mb-1">
                  1
                </span>
                <span className="text-[10px] text-ink-3 leading-normal block">
                  O líder cria a sala e compartilha o código/link com a party.
                </span>
              </div>
              <div className="p-3 rounded-md bg-paper-3 border border-border">
                <span className="text-sage font-medium text-lg block mb-1">
                  2
                </span>
                <span className="text-[10px] text-ink-3 leading-normal block">
                  Os membros ativam o áudio na sala sincronizada.
                </span>
              </div>
              <div className="p-3 rounded-md bg-paper-3 border border-border">
                <span className="text-sage font-medium text-lg block mb-1">
                  3
                </span>
                <span className="text-[10px] text-ink-3 leading-normal block">
                  O líder dá start. A contagem e os alertas de voz rodam
                  sincronizados!
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Supported Bosses Grid — hidden for now */}
      {/*
      <div className="mt-12">
        <h2 className="text-xl font-medium text-ink mb-2">Bosses Suportados</h2>
        <p className="text-sm text-ink-3 mb-6">
          Selecione um template ao criar uma sala ou configure mecânicas
          personalizadas para qualquer boss.
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {PREDEFINED_BOSSES.map((boss) => (
            <button
              key={boss.id}
              type="button"
              onClick={() => handleSelectBossTemplate(boss)}
              className="group relative text-left p-4 rounded-md border border-border bg-paper-2 hover:border-sage hover:bg-sage-light transition-all duration-200"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="w-2 h-2 rounded-pill bg-sage mt-1 group-hover:scale-125 transition-transform" />
                <span className="text-[9px] font-medium text-ink-3 uppercase tracking-wider border border-border bg-paper-3 px-2 py-0.5 rounded-pill">
                  {boss.mechanics.length} mecânicas
                </span>
              </div>
              <div className="font-medium text-sm text-ink group-hover:text-sage transition-colors mb-1">
                {t(boss.name)}
              </div>
              <div className="text-[11px] text-ink-3 line-clamp-2 leading-tight">
                {t(boss.description)}
              </div>
            </button>
          ))}
        </div>
      </div>
      */}
    </div>
  );
}
