"use client";

import { useTranslations } from "next-intl";
import type { PackMember } from "@/domains/pet/party-pack";
import { PetMotionProvider, Riseling } from "./riseling";
import { usePetCopy } from "./use-pet-copy";

/** A short vocation code, like EK or MS. */
function vocationCode(vocation: string | null): string {
  if (!vocation) return "";
  const words = vocation.split(" ");
  return words.length > 1
    ? words
        .map((word) => word[0])
        .join("")
        .toUpperCase()
    : vocation.slice(0, 2).toUpperCase();
}

export function PartyPack({
  members,
  hunts,
}: {
  members: PackMember[];
  hunts?: number;
}) {
  const t = useTranslations("Riselings.party");
  const ta = useTranslations("Riselings");
  const copy = usePetCopy();
  if (members.length === 0) return null;
  return (
    <section
      aria-labelledby="party-pack"
      className="mx-auto w-full max-w-[1200px] px-4 sm:px-8 mb-4"
    >
      <div className="flex flex-col gap-3 rounded-[28px] bg-paper-2 p-5 shadow-[var(--shadow)]">
        <div>
          <h2 id="party-pack" className="text-lg font-semibold text-ink">
            {t("title")}
          </h2>
          {hunts !== undefined && (
            <p className="text-[13px] text-ink-2">{t("subtitle", { hunts })}</p>
          )}
        </div>
        <ul className="flex flex-wrap gap-4">
          {members.map((member) => {
            const name = copy.bodyName(
              member.pet.species,
              member.pet.stage,
              member.pet.name,
            );
            return (
              <li key={member.character} className="flex flex-col items-center">
                <PetMotionProvider motion={member.pet.motion}>
                  <Riseling
                    species={member.pet.species}
                    stage={member.pet.stage}
                    aura={member.pet.aura}
                    size={64}
                    alt={ta("alt.pet", {
                      name,
                      kind: copy.kind(member.pet.species),
                      level: member.pet.level,
                    })}
                  />
                </PetMotionProvider>
                <span className="text-[13px] font-semibold text-ink">
                  {member.character}
                </span>
                <span className="text-[12px] text-ink-2">
                  {t("member", {
                    voc: vocationCode(member.vocation),
                    pet: name,
                  })}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
