"use client";

import type { PetSpecies } from "@tibiarise/shared";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { choosePetAction } from "@/app/actions/pet";
import { DISPLAY_FONT } from "@/components/dashboard/account-glyphs";
import {
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
  TEXT_BUTTON,
} from "@/components/dashboard/onboarding/buttons";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { EggPicker, EggStory, useEggChoice } from "./egg-picker";
import { Faisca } from "./riseling";

interface PetWelcomeProps {
  open: boolean;
  /** An egg already picked, shown selected so it can be swapped. */
  current: { species: PetSpecies; name: string | null } | null;
  onStart: () => void;
  onVerify: () => void;
  onSkip: () => void;
  onClosed: () => void;
}

const UNLOCKS = ["xp", "companion", "tools"] as const;

/**
 * The welcome dialog when Riselings are on: the Faísca speaks and the player
 * picks an egg. The buttons and the visibility rules are the guide's own.
 */
export function PetWelcome({
  open,
  current,
  onStart,
  onVerify,
  onSkip,
  onClosed,
}: PetWelcomeProps) {
  const t = useTranslations("Riselings");
  const tw = useTranslations("Dashboard.Onboarding.welcome");
  const { species, setSpecies, name, setName } = useEggChoice(
    current?.species ?? "brie",
  );

  /** Saves the egg, then runs the guide's own handler. Skip saves nothing. */
  const withEgg = (next: () => void) => async () => {
    const result = await choosePetAction(species, name || current?.name || "");
    if (!result.ok) {
      toast.error(t("picker.failed"));
    } else {
      track("pet_egg_chosen", {
        species,
        place: "welcome",
        before_verification: true,
        named: name.trim() !== "",
      });
    }
    next();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) void withEgg(onStart)();
      }}
    >
      <DialogContent
        closeLabel={tw("close")}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onClosed();
        }}
        className="flex max-h-[calc(100dvh-2rem)] flex-col gap-4 overflow-hidden sm:max-w-[600px]"
      >
        <DialogHeader className="pr-10 text-left sm:text-left">
          <p className="text-[13px] font-medium text-brand-text">
            {t("welcome.eyebrow")}
          </p>
          <DialogTitle
            className="font-display text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink"
            style={DISPLAY_FONT}
          >
            {t("welcome.title")}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {t("welcome.faisca")}
          </DialogDescription>
        </DialogHeader>

        {/* Only this part scrolls: the title and the buttons stay in view. */}
        <div className="-mx-1 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-1">
          <div className="flex items-start gap-3 rounded-[20px] bg-paper-3 p-4">
            <Faisca variant="faisca_fala" size={64} alt={t("faisca.alt")} />
            <p className="text-[14px] text-ink">{t("welcome.faisca")}</p>
          </div>

          <EggPicker value={species} onChange={setSpecies} />
          <EggStory species={species} />

          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] text-ink-2">
              {t("picker.nameLabel")}
            </span>
            <input
              value={name}
              maxLength={24}
              onChange={(event) => setName(event.target.value)}
              placeholder={t("picker.namePlaceholder")}
              className="h-11 rounded-[14px] bg-paper-3 px-3 text-[14px] text-ink"
            />
          </label>

          <ul className="flex flex-col gap-1 text-[13px] text-ink-2 [@media(max-height:820px)]:hidden">
            {UNLOCKS.map((key) => (
              <li key={key}>{tw(`why.${key}`)}</li>
            ))}
          </ul>
          <p className="text-[12px] text-ink-3">{t("picker.swap")}</p>
        </div>

        <div className="flex shrink-0 flex-col gap-2">
          <button
            type="button"
            onClick={withEgg(onVerify)}
            className={cn(PRIMARY_BUTTON, "w-full")}
          >
            {tw("verify")}
          </button>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" onClick={onSkip} className={TEXT_BUTTON}>
              {tw("skip")}
            </button>
            <button
              type="button"
              onClick={withEgg(onStart)}
              className={SECONDARY_BUTTON}
            >
              {tw("later")}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
