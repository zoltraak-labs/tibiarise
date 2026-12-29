"use client";

import { PlusIcon } from "@phosphor-icons/react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  ProfileFrame,
  VocationAvatar,
} from "@tibiarise/ui";
import { setCookie } from "cookies-next";
import { useTranslations } from "next-intl";
import { CharacterMenu } from "@/components/dashboard/character-actions";
import { SELECTED_CHARACTER_COOKIE } from "@/domains/dashboard/selection";
import { Link, useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import type { DashboardCharacter } from "@/models/personal-dashboard.model";
import type { BadgeTier } from "@/utils/calculate-badges";
import { CHIP, useFormat } from "./shared";

/** One character at a time; the choice is remembered in a cookie. */
export function CharacterHeader({
  characters,
  character,
  onAdd,
}: {
  characters: DashboardCharacter[];
  character: DashboardCharacter;
  onAdd?: () => void;
}) {
  const t = useTranslations("Dashboard.Personal");
  const format = useFormat();
  const router = useRouter();
  const select = (id: string) => {
    setCookie(SELECTED_CHARACTER_COOKIE, id, {
      maxAge: 31_536_000,
      sameSite: "lax",
    });
    router.refresh();
  };

  return (
    <header className="flex flex-wrap items-center gap-3 px-1 sm:gap-4">
      <ProfileFrame tier={character.frameTier as BadgeTier} size={72}>
        <VocationAvatar
          vocation={character.vocation}
          name={character.name}
          photoUrl={character.avatarUrl}
          size="fill"
        />
      </ProfileFrame>
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[22px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[34px]">
          <Link href={`/character/${encodeURIComponent(character.name)}`}>
            {character.name}
          </Link>
        </h1>
        <p className="truncate text-[13px] text-ink-2">
          {t("header.line", {
            vocation: character.vocation ?? "",
            level: format.number(character.level),
            world: character.world,
          })}
        </p>
      </div>
      <div className="flex max-w-full items-center gap-2 overflow-x-auto py-1">
        {characters.length > 1 && (
          <DropdownMenu>
            <DropdownMenuTrigger className={cn(CHIP, "sm:hidden")}>
              {t("switch.button")}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {characters.map((item) => (
                <DropdownMenuItem
                  key={item.id}
                  onSelect={() => select(item.id)}
                >
                  <VocationAvatar
                    vocation={item.vocation}
                    name={item.name}
                    size={24}
                  />
                  {item.name}
                </DropdownMenuItem>
              ))}
              {onAdd && (
                <DropdownMenuItem onSelect={onAdd}>
                  <PlusIcon size={18} aria-hidden="true" />
                  {t("switch.add")}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {characters.length > 1 && (
          <ul aria-label={t("switch.label")} className="hidden gap-2 sm:flex">
            {characters.map((item) => {
              const current = item.id === character.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-pressed={current}
                    aria-label={item.name}
                    title={item.name}
                    onClick={() => select(item.id)}
                    className={cn(
                      "flex h-11 cursor-pointer items-center gap-2 rounded-full bg-paper-2 p-1.5 text-[13px] font-medium text-ink focus-visible:outline-2 focus-visible:outline-brand",
                      current && "pr-4",
                    )}
                  >
                    <VocationAvatar
                      vocation={item.vocation}
                      name={item.name}
                      size={32}
                    />
                    {current && (
                      <span className="whitespace-nowrap">{item.name}</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {onAdd && (
          <button
            type="button"
            onClick={onAdd}
            aria-label={t("switch.add")}
            title={t("switch.add")}
            className={cn(
              "flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-paper-2 text-ink-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-brand",
              characters.length > 1 && "hidden sm:flex",
            )}
          >
            <PlusIcon size={18} aria-hidden="true" />
          </button>
        )}
        <CharacterMenu character={character} />
      </div>
    </header>
  );
}
