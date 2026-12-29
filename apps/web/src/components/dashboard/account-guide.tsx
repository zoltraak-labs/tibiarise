"use client";

import { AnimatePresence } from "framer-motion";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { markPetVisitAction } from "@/app/actions/pet";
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
import type { OnboardingState } from "@/domains/onboarding/onboarding";
import type { PetState } from "@/domains/pet/pet-state";

export type AccountGuideProps = {
  onboarding: OnboardingState;
  pet: PetState | null;
  riselings: boolean;
  mainCharacter: string | null;
};

/**
 * What every version of the account overview carries around its content: the
 * onboarding guide, the pet's news and the dialog that verifies a character.
 */
export function AccountGuide({
  onboarding: initialOnboarding,
  pet,
  riselings,
  mainCharacter,
  children,
}: AccountGuideProps & {
  children: (guide: {
    reopen: React.ReactNode;
    banners: React.ReactNode;
    openVerify: () => void;
  }) => React.ReactNode;
}) {
  const tOnboarding = useTranslations("Dashboard.Onboarding");
  const copy = usePetCopy();
  const onboarding = useOnboarding(initialOnboarding);
  const showChecklist = onboarding.view.showChecklist;
  const [seen, setSeen] = useState({ meal: false, back: false, evo: false });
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

  const reopen = !showChecklist && (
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
  );

  const banners = (
    <>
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
    </>
  );

  return (
    <PetMotionProvider motion={pet?.settings.motion ?? "system"}>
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

      {children({ reopen, banners, openVerify: () => setVerifying(true) })}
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
    </PetMotionProvider>
  );
}
