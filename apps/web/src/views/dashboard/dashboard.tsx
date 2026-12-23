"use client";

import { AchievementBadge, ProfileFrame, VocationAvatar } from "@tibiarise/ui";
import { AnimatePresence } from "framer-motion";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { markPetVisitAction } from "@/app/actions/pet";
import { GOLD_HUNTER_GLYPH } from "@/components/dashboard/account-glyphs";
import {
  CharacterMenu,
  PreviousOwnerNotice,
} from "@/components/dashboard/character-actions";
import { RAISED_BUTTON } from "@/components/dashboard/onboarding/buttons";
import { OnboardingChecklist } from "@/components/dashboard/onboarding/onboarding-checklist";
import { OnboardingWelcome } from "@/components/dashboard/onboarding/onboarding-welcome";
import { useOnboarding } from "@/components/dashboard/onboarding/use-onboarding";
import { VerifyCharacter } from "@/components/dashboard/verify-character";
import { EggOffer } from "@/components/pet/egg-offer";
import {
  EvolutionModal,
  MealBanner,
  WelcomeBackBanner,
} from "@/components/pet/pet-banners";
import { PetLine } from "@/components/pet/pet-line";
import { PetWelcome } from "@/components/pet/pet-welcome";
import { PetMotionProvider } from "@/components/pet/riseling";
import { usePetCopy } from "@/components/pet/use-pet-copy";
import { CountUp } from "@/components/shared/count-up";
import { Link } from "@/i18n/routing";
import {
  type AppLocale,
  formatCompact,
  formatGoldKk,
  formatNumber,
} from "@/lib/format";
import type {
  AccountOverview,
  OverviewCharacter,
} from "@/services/account/get-account-overview";
import { BADGE_GLYPHS } from "@/utils/badge-glyphs";
import type { BadgeTier } from "@/utils/calculate-badges";

interface DashboardViewProps {
  overview: AccountOverview;
}

const HIGH_TIERS: BadgeTier[] = ["veterano", "mestre", "lendario"];

const GOLD_GLOW =
  "radial-gradient(90% 80% at 0% 0%, rgba(232,180,60,0.16), rgba(232,180,60,0) 55%)";
const SILVER_GLOW =
  "radial-gradient(90% 80% at 0% 0%, rgba(150,160,175,0.14), rgba(150,160,175,0) 55%)";

const display = { fontVariationSettings: "'SOFT' 100, 'opsz' 144" } as const;

function CharacterCard({ character }: { character: OverviewCharacter }) {
  const t = useTranslations("Dashboard.Home");
  const tc = useTranslations("CharacterPage.header");
  const locale = useLocale() as AppLocale;

  const lastDay =
    character.lastDayXp !== null
      ? `+${formatCompact(character.lastDayXp, locale)}`
      : t("noValue");
  const goal = character.goal
    ? t("goalLevel", { level: formatNumber(character.goal.level, locale) })
    : t("noValue");

  return (
    <article
      data-reveal=""
      className="flex flex-col gap-[18px] rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]"
      style={{
        backgroundImage: HIGH_TIERS.includes(character.tier)
          ? GOLD_GLOW
          : SILVER_GLOW,
      }}
    >
      <div className="flex items-center gap-[18px]">
        <ProfileFrame tier={character.tier} size={88}>
          <VocationAvatar
            vocation={character.vocation}
            name={character.name}
            photoUrl={character.avatarUrl}
            size="fill"
          />
        </ProfileFrame>
        <div className="min-w-0 flex-1">
          <h3
            className="truncate font-display text-[28px] font-semibold tracking-[-0.015em] text-ink"
            style={display}
          >
            {character.name}
          </h3>
          <p className="truncate text-[13px] text-ink-2">
            {character.vocation || t("card.unknownVocation")} ·{" "}
            {character.world}
          </p>
        </div>
        <span
          className="font-display text-[30px] font-semibold tracking-[-0.015em] text-ink"
          style={display}
        >
          {formatNumber(character.level, locale)}
        </span>
      </div>

      <dl className="grid grid-cols-3 gap-2">
        <div className="rounded-[18px] bg-paper-3 px-3.5 py-3">
          <dt className="text-xs text-ink-2">{t("lastDay")}</dt>
          <dd className="text-[17px] font-semibold text-brand-text">
            {lastDay}
          </dd>
        </div>
        <div className="rounded-[18px] bg-paper-3 px-3.5 py-3">
          <dt className="text-xs text-ink-2">{t("streak")}</dt>
          <dd className="text-[17px] font-semibold text-ink">
            {t("streakDays", { days: character.streak })}
          </dd>
        </div>
        <div className="rounded-[18px] bg-paper-3 px-3.5 py-3">
          <dt className="text-xs text-ink-2">{t("goal")}</dt>
          <dd className="text-[17px] font-semibold text-ink">{goal}</dd>
        </div>
      </dl>

      <div className="flex flex-wrap items-center gap-3">
        {character.showcase.length > 0 && (
          <>
            <span className="text-xs text-ink-2">{t("showcase")}</span>
            <div className="flex flex-1 gap-1.5">
              {character.showcase.map((badge) => (
                <AchievementBadge
                  key={badge.id}
                  glyph={BADGE_GLYPHS[badge.id]}
                  tier={badge.tier}
                  size={40}
                  label={`${tc(`badges.${badge.id}`)} · ${tc(`tiers.${badge.tier}` as "tiers.novato")}`}
                />
              ))}
            </div>
          </>
        )}
        <div className="ml-auto flex items-center gap-2">
          <Link
            href={`/character/${encodeURIComponent(character.name)}`}
            className="inline-flex h-11 items-center rounded-full bg-ink px-4 text-[13px] font-semibold text-paper"
          >
            {t("openProfile")}
          </Link>
          <CharacterMenu character={character} />
        </div>
      </div>
      {character.hasPreviousOwnerData && (
        <PreviousOwnerNotice characterId={character.id} />
      )}
    </article>
  );
}

export const DashboardView = ({ overview }: DashboardViewProps) => {
  const t = useTranslations("Dashboard.Home");
  const tOnboarding = useTranslations("Dashboard.Onboarding");
  const locale = useLocale() as AppLocale;
  const { characters, profit, parties } = overview;
  const onboarding = useOnboarding(overview.onboarding);
  const showChecklist = onboarding.view.showChecklist;
  const { pet, riselings } = overview;
  const copy = usePetCopy();
  const [seen, setSeen] = useState({ meal: false, back: false, evo: false });
  const mainCharacter = characters[0]?.name ?? null;
  const [verifying, setVerifying] = useState(false);
  const [verifyName, setVerifyName] = useState("");

  // The guide links here with ?verify=1, a profile with ?name=. The dialog
  // opens and the address is cleaned, so going back doesn't open it again.
  const params = useSearchParams();
  useEffect(() => {
    const name = params.get("name")?.trim().slice(0, 40) ?? "";
    if (params.get("verify") !== "1" && !name) return;
    setVerifyName(name);
    setVerifying(true);
    window.history.replaceState(null, "", window.location.pathname);
  }, [params]);

  // The pet gets one card: what happened to it, or how it is now.
  const petBanner = !pet?.hatched
    ? null
    : pet.showWelcomeBack && !seen.back
      ? "back"
      : pet.showMeal && !seen.meal
        ? "meal"
        : null;

  // A visit is what the welcome-back banner counts from.
  useEffect(() => {
    if (pet?.hatched) void markPetVisitAction();
  }, [pet?.hatched]);

  // Keep keyboard focus on the guide's controls when it opens or closes:
  // whichever control mounts next takes it.
  const focusNext = useRef<"heading" | "reopen" | null>(null);
  const focusOnMount =
    (target: "heading" | "reopen") => (element: HTMLElement | null) => {
      if (element && focusNext.current === target) {
        element.focus();
        focusNext.current = null;
      }
    };

  const closeGuide = (how: "completed" | "skipped") => {
    focusNext.current = "reopen";
    onboarding.dismiss(how);
  };

  return (
    <PetMotionProvider motion={pet?.settings.motion ?? "system"}>
      <div className="mx-auto min-h-dvh w-full max-w-[1200px] px-4 pb-12 sm:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4 px-1 pb-4">
          <h1
            className="font-display text-[40px] font-semibold leading-[1.1] tracking-[-0.025em] text-ink sm:text-[46px]"
            style={display}
          >
            {t("accountTitle")}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            {!showChecklist && (
              <button
                id="onboarding-reopen"
                ref={focusOnMount("reopen")}
                type="button"
                onClick={() => {
                  focusNext.current = "heading";
                  onboarding.reopen();
                }}
                className={RAISED_BUTTON}
              >
                {tOnboarding("reopen")}
              </button>
            )}
            {characters.length > 0 && (
              <button
                type="button"
                onClick={() => setVerifying(true)}
                className="inline-flex h-11 cursor-pointer items-center rounded-full bg-brand px-5 text-sm font-semibold text-[#0d0e10]"
              >
                + {t("addCharacter")}
              </button>
            )}
          </div>
        </header>

        {riselings ? (
          <PetWelcome
            current={pet ? { species: pet.species, name: pet.name } : null}
            open={onboarding.view.showWelcome}
            onStart={onboarding.start}
            onSkip={() => onboarding.dismiss("skipped")}
            onClosed={() =>
              document
                .getElementById(
                  showChecklist ? "onboarding-title" : "onboarding-reopen",
                )
                ?.focus()
            }
            onVerify={async () => {
              await onboarding.start();
              setVerifying(true);
            }}
          />
        ) : (
          <OnboardingWelcome
            open={onboarding.view.showWelcome}
            onStart={onboarding.start}
            onSkip={() => onboarding.dismiss("skipped")}
            onClosed={() =>
              document
                .getElementById(
                  showChecklist ? "onboarding-title" : "onboarding-reopen",
                )
                ?.focus()
            }
            onVerify={async () => {
              await onboarding.start();
              setVerifying(true);
            }}
          />
        )}

        <div className="flex flex-col gap-4">
          {pet?.hatched && pet.showEvolution && !seen.evo && (
            <EvolutionModal
              pet={pet}
              character={mainCharacter}
              onClose={() => setSeen((value) => ({ ...value, evo: true }))}
            />
          )}
          {petBanner === "meal" && pet && (
            <MealBanner
              pet={pet}
              onSeen={() => setSeen((value) => ({ ...value, meal: true }))}
            />
          )}
          {petBanner === "back" && pet && (
            <WelcomeBackBanner
              pet={pet}
              onSeen={() => setSeen((value) => ({ ...value, back: true }))}
            />
          )}
          {riselings && !pet && !onboarding.view.showWelcome && (
            <EggOffer verified={Boolean(onboarding.view.steps[0]?.done)} />
          )}
          {pet && !pet.hidden && !petBanner && <PetLine pet={pet} />}
          <AnimatePresence initial={false}>
            {showChecklist && (
              <OnboardingChecklist
                key="onboarding"
                view={onboarding.view}
                onSkip={() => closeGuide("skipped")}
                onFinish={() => closeGuide("completed")}
                headingRef={focusOnMount("heading")}
                petName={
                  riselings && pet
                    ? copy.bodyName(pet.species, pet.stage, pet.name)
                    : undefined
                }
                riselings={riselings}
              />
            )}
          </AnimatePresence>

          <section
            aria-labelledby="account-characters"
            className="grid grid-cols-1 gap-4 md:grid-cols-[repeat(auto-fit,minmax(340px,1fr))]"
          >
            <h2 id="account-characters" className="sr-only">
              {t("charactersTitle")}
            </h2>
            {characters.length === 0 ? (
              <div className="col-span-full flex flex-col items-center gap-5 rounded-[32px] border-[1.5px] border-dashed border-ink-4 bg-paper-2 px-6 py-14 text-center">
                <h3
                  className="font-display text-[26px] font-semibold text-ink"
                  style={display}
                >
                  {t("empty.title")}
                </h3>
                <p className="max-w-[420px] text-sm text-ink-2">
                  {t("empty.description")}
                </p>
                <ol className="space-y-1.5 text-[13px] text-ink-2">
                  <li>1. {t("empty.step1")}</li>
                  <li>2. {t("empty.step2")}</li>
                  <li>3. {t("empty.step3")}</li>
                </ol>
                <button
                  type="button"
                  onClick={() => setVerifying(true)}
                  className="inline-flex h-11 cursor-pointer items-center rounded-full bg-brand px-6 text-sm font-semibold text-[#0d0e10]"
                >
                  + {t("empty.cta")}
                </button>
              </div>
            ) : (
              characters.map((character) => (
                <CharacterCard key={character.id} character={character} />
              ))
            )}
          </section>

          <VerifyCharacter
            open={verifying}
            onOpenChange={setVerifying}
            initialName={verifyName}
            egg={
              riselings && pet && !pet.hatched
                ? { species: pet.species, name: pet.name }
                : null
            }
          />

          <div className="flex flex-wrap gap-4">
            <section
              data-reveal=""
              aria-labelledby="account-profit"
              className="flex min-w-0 flex-[1_1_360px] flex-col gap-3 rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]"
            >
              <div className="flex items-center justify-between">
                <h2
                  id="account-profit"
                  className="text-lg font-semibold tracking-[-0.02em] text-ink"
                >
                  {t("profit.title")}
                </h2>
                <Link
                  href="/dashboard/profit-manager"
                  className="text-[13px] text-ink-2 hover:text-ink"
                >
                  {t("profit.open")}
                </Link>
              </div>
              {profit.hunts === 0 && profit.totalNet === 0 ? (
                <>
                  <p className="text-sm text-ink-2">{t("profit.empty")}</p>
                  <div className="flex items-center gap-3.5 rounded-[20px] bg-paper-3 p-3">
                    <AchievementBadge
                      glyph={GOLD_HUNTER_GLYPH}
                      tier="none"
                      locked
                      size={44}
                      label={t("profit.goldHunter")}
                    />
                    <span className="flex-1 text-[13px] text-ink">
                      {t("profit.goldHunter")}
                    </span>
                    <Link
                      href="/dashboard/profit-manager"
                      className="inline-flex h-11 items-center rounded-full bg-brand px-3.5 text-[13px] font-semibold text-[#0d0e10] sm:h-9"
                    >
                      {t("profit.register")}
                    </Link>
                  </div>
                </>
              ) : (
                <div className="rounded-[20px] bg-paper-3 p-4">
                  <div className="text-xs text-ink-2">{t("profit.total")}</div>
                  <div
                    className="font-display text-[34px] font-semibold leading-tight tracking-[-0.015em] text-ink"
                    style={display}
                  >
                    <CountUp
                      value={profit.totalNet}
                      format={(v) => formatGoldKk(v, locale)}
                    />
                  </div>
                  <div className="text-[13px] text-ink-2">
                    {t("profit.entries", {
                      count: profit.hunts,
                      characters: characters.length,
                    })}
                  </div>
                </div>
              )}
            </section>

            <section
              data-reveal=""
              aria-labelledby="account-parties"
              className="flex min-w-0 flex-[1_1_360px] flex-col gap-2.5 rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]"
            >
              <div className="flex items-center justify-between">
                <h2
                  id="account-parties"
                  className="text-lg font-semibold tracking-[-0.02em] text-ink"
                >
                  {t("parties.title")}
                </h2>
                <Link
                  href="/dashboard/party"
                  className="text-[13px] text-ink-2 hover:text-ink"
                >
                  {t("parties.viewAll")}
                </Link>
              </div>
              {parties.length === 0 ? (
                <p className="text-sm text-ink-2">{t("parties.empty")}</p>
              ) : (
                parties.map((party) => (
                  <Link
                    key={party.id}
                    href={`/dashboard/party/${party.id}`}
                    className="lift flex items-center gap-3 rounded-[18px] bg-paper-3 px-3 py-2.5 text-ink"
                  >
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {party.name}
                    </span>
                    <span className="text-xs text-ink-2">
                      {t("parties.members", { count: party.memberCount })}
                    </span>
                    <span className="text-[13px] font-semibold text-brand-text">
                      {formatGoldKk(party.netBalance, locale)}
                    </span>
                  </Link>
                ))
              )}
            </section>
          </div>
        </div>
      </div>
    </PetMotionProvider>
  );
};
