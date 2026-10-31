"use client";

import { PET_SPECIES } from "@tibiarise/shared";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { PRIMARY_BUTTON } from "@/components/dashboard/onboarding/buttons";
import { Riseling } from "@/components/pet/riseling";
import { usePetCopy } from "@/components/pet/use-pet-copy";
import { Link } from "@/i18n/routing";

/** The five eggs and the way to pick one. Decorative sprites; the names are text. */
export function HomeEggs() {
  const t = useTranslations("Riselings.home");
  const copy = usePetCopy();
  const session = useSession();
  const signedIn = session.status === "authenticated";
  return (
    <section
      aria-labelledby="home-eggs"
      data-reveal=""
      className="flex flex-col gap-4 rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)] sm:p-8"
    >
      <div className="max-w-[640px]">
        <p className="text-[13px] font-medium text-brand-text">
          {t("eyebrow")}
        </p>
        <h2
          id="home-eggs"
          className="font-display text-[30px] font-semibold leading-tight tracking-[-0.02em] text-ink"
          style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
        >
          {t("title")}
        </h2>
        <p className="mt-2 text-[14px] text-ink-2">{t("body")}</p>
      </div>
      <ul className="grid grid-cols-5 gap-2">
        {PET_SPECIES.map((species) => (
          <li
            key={species}
            className="flex flex-col items-center gap-1 rounded-[18px] bg-paper-3 py-3"
          >
            <Riseling species={species} stage="egg" size={64} />
            <span className="text-[13px] font-semibold text-ink">
              {copy.speciesName(species)}
            </span>
            <span className="text-[11px] text-ink-2">
              {copy.vocation(species)}
            </span>
          </li>
        ))}
      </ul>
      <div>
        <Link
          href={signedIn ? "/dashboard/pet" : "/dashboard"}
          className={PRIMARY_BUTTON}
        >
          {signedIn ? t("openPet") : t("cta")}
        </Link>
      </div>
    </section>
  );
}
