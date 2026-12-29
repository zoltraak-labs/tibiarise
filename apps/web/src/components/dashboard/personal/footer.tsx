"use client";

import { useTranslations } from "next-intl";
import { usePetCopy } from "@/components/pet/use-pet-copy";
import { Link } from "@/i18n/routing";
import type { PersonalDashboard } from "@/models/personal-dashboard.model";
import { CHIP, useFormat } from "./shared";

function Shortcut({
  label,
  value,
  detail,
  href,
  action,
}: {
  label: string;
  value: string;
  detail: string;
  href: string;
  action: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-[20px] bg-paper-2 p-5 shadow-[var(--shadow)]">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] text-ink-2">{label}</p>
        <p className="truncate text-lg font-semibold text-ink">{value}</p>
        <p className="truncate text-xs text-ink-2">{detail}</p>
      </div>
      <Link href={href} className={CHIP}>
        {action}
      </Link>
    </div>
  );
}

export function Shortcuts({ data }: { data: PersonalDashboard }) {
  const t = useTranslations("Dashboard.Personal.footer");
  const format = useFormat();
  const copy = usePetCopy();
  const { pet, profit30, achievements, party } = data;

  return (
    <div className="grid gap-4 md:grid-cols-[repeat(auto-fit,minmax(260px,1fr))]">
      {pet?.hatched && !pet.hidden ? (
        <Shortcut
          label={t("pet", {
            name: copy.bodyName(pet.species, pet.stage, pet.name),
          })}
          value={t("petLevel", { level: pet.level })}
          detail={t("sparks", { into: pet.into, span: pet.span })}
          href="/dashboard/pet"
          action={t("seePet")}
        />
      ) : (
        achievements && (
          <Shortcut
            label={t("achievements")}
            value={t("points", { points: format.number(achievements.points) })}
            detail={t("titles", { count: achievements.titles })}
            href={`/character/${encodeURIComponent(data.character.name)}`}
            action={t("seeProfile")}
          />
        )
      )}
      <Shortcut
        label={t("profit")}
        value={format.gold(profit30.net)}
        detail={t("hunts", { count: profit30.hunts })}
        href="/dashboard/profit-manager"
        action={t("seeProfit")}
      />
      {party ? (
        <Shortcut
          label={party.name}
          value={format.gold(party.net)}
          detail={t("members", { count: party.members })}
          href={`/dashboard/party/${party.id}`}
          action={t("seeParty")}
        />
      ) : (
        <Shortcut
          label={t("parties")}
          value={t("noParty")}
          detail={t("split")}
          href="/dashboard/party"
          action={t("createParty")}
        />
      )}
    </div>
  );
}
