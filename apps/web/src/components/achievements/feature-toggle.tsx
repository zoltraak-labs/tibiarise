"use client";

import type { BadgeId } from "@tibiarise/shared";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { setFeaturedAchievements } from "@/app/actions/achievements";
import { FEATURED_MAX } from "@/lib/achievements-ui";

/**
 * "Feature on profile" toggle of one achievement. The verified owner pins up
 * to three; the profile shows them first.
 */
export function FeatureToggle({
  characterId,
  id,
  featured,
}: {
  characterId: string;
  id: BadgeId;
  featured: BadgeId[];
}) {
  const t = useTranslations("AchievementsPage.feature");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(false);
  const pinned = featured.includes(id);
  const full = !pinned && featured.length >= FEATURED_MAX;

  const toggle = () => {
    setError(false);
    const next = pinned
      ? featured.filter((item) => item !== id)
      : [...featured, id];
    startTransition(async () => {
      const result = await setFeaturedAchievements(characterId, next);
      if (result.ok) router.refresh();
      else setError(true);
    });
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        aria-pressed={pinned}
        disabled={pending || full}
        onClick={toggle}
        title={full ? t("full", { max: FEATURED_MAX }) : undefined}
        className={`press min-h-11 rounded-full px-3 text-[12px] font-medium disabled:opacity-50 ${
          pinned ? "bg-gold-tint text-gold-text" : "bg-paper-3 text-ink"
        }`}
      >
        {pinned ? t("pinned") : t("pin")}
      </button>
      {error ? (
        <span role="alert" className="text-[11px] text-danger">
          {t("error")}
        </span>
      ) : null}
    </div>
  );
}
