"use client";

import { useTranslations } from "next-intl";
import { Faisca } from "./riseling";
import { useRiselings } from "./riselings-flag";

type Empty = "party" | "tracking" | "timeline";

/**
 * Only the Faísca, never the player's pet, in an empty state. Not for
 * loading, where the design system asks for a skeleton.
 */
export function FaiscaNote({ kind }: { kind: Empty }) {
  const t = useTranslations("Riselings");
  const enabled = useRiselings();
  if (!enabled) return null;
  return (
    <div className="flex items-center justify-center gap-3 pt-2 text-left">
      <Faisca variant="faisca_idle" size={64} alt={t("faisca.alt")} />
      <p className="max-w-[360px] text-[13px] text-ink-2">
        {t(`empty.${kind}`)}
      </p>
    </div>
  );
}
