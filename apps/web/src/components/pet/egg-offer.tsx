"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { choosePetAction } from "@/app/actions/pet";
import { DISPLAY_FONT } from "@/components/dashboard/account-glyphs";
import { PRIMARY_BUTTON } from "@/components/dashboard/onboarding/buttons";
import { track } from "@/lib/analytics";
import { EggPicker, EggStory, useEggChoice } from "./egg-picker";

/**
 * Offered on the dashboard to an account that has a verified character and
 * no pet yet. The egg hatches as soon as it is picked.
 */
export function EggOffer({
  place = "dashboard",
  verified = true,
}: {
  place?: "dashboard" | "pet_page";
  /** The account has a verified character: the egg then hatches at once. */
  verified?: boolean;
}) {
  const t = useTranslations("Riselings");
  const router = useRouter();
  const { species, setSpecies, name, setName } = useEggChoice();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(false);

  const choose = () =>
    startTransition(async () => {
      const result = await choosePetAction(species, name);
      if (!result.ok) {
        setError(true);
        toast.error(t("picker.failed"));
        return;
      }
      track("pet_egg_chosen", {
        species,
        place,
        before_verification: !verified,
        named: name.trim() !== "",
      });
      if (result.hatched) track("pet_hatched", { species });
      router.refresh();
    });

  return (
    <section
      aria-labelledby="egg-offer-title"
      className="flex flex-col gap-4 rounded-[32px] bg-paper-2 p-5 shadow-[var(--shadow)] sm:p-6"
    >
      <div>
        <h2
          id="egg-offer-title"
          className="font-display text-[24px] font-semibold tracking-[-0.02em] text-ink"
          style={DISPLAY_FONT}
        >
          {t("dashboard.offer.title")}
        </h2>
        <p className="mt-1 text-[14px] text-ink-2">
          {verified
            ? t("dashboard.offer.body")
            : t("dashboard.offer.bodyUnverified")}
        </p>
      </div>
      <EggPicker value={species} onChange={setSpecies} />
      <EggStory species={species} />
      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] text-ink-2">{t("picker.nameLabel")}</span>
        <input
          value={name}
          maxLength={24}
          onChange={(event) => setName(event.target.value)}
          placeholder={t("picker.namePlaceholder")}
          className="h-11 rounded-[14px] bg-paper-3 px-3 text-[14px] text-ink"
        />
      </label>
      {error && (
        <p role="alert" className="text-[13px] text-danger">
          {t("picker.failed")}
        </p>
      )}
      <button
        type="button"
        onClick={choose}
        disabled={pending}
        className={PRIMARY_BUTTON}
      >
        {t("picker.confirm")}
      </button>
    </section>
  );
}
