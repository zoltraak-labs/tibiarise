"use client";

import { useQueryClient } from "@tanstack/react-query";
import { followButtonState } from "@tibiarise/shared";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Link } from "@/i18n/routing";
import { type FollowSource, track } from "@/lib/analytics";
import { cn } from "@/lib/utils";

export interface FollowActor {
  signedIn: boolean;
  active: { id: string; name: string } | null;
  characters: { id: string; name: string }[];
}

interface FollowButtonProps {
  /** Character to follow. */
  name: string;
  verified?: boolean;
  following: boolean;
  /** The target is one of the viewer's own characters. */
  isOwnCharacter: boolean;
  actor: FollowActor;
  source: FollowSource;
  onChange?: (following: boolean) => void;
  className?: string;
}

const STYLE = {
  follow: "bg-brand font-semibold text-[#15161A] hover:opacity-90",
  following: "bg-paper-4 text-ink",
  unfollow:
    "bg-transparent font-medium text-danger shadow-[inset_0_0_0_1.5px_var(--danger)]",
  you: "bg-transparent text-ink-3 shadow-[inset_0_0_0_1.5px_var(--paper-4)]",
} as const;

/**
 * Follow button with the four states of the boards: Seguir, Seguindo,
 * Deixar de seguir (on hover or focus of "Seguindo") and Você. Signed-out
 * visitors are sent to log in and come back to the same page.
 */
export function FollowButton({
  name,
  verified = false,
  following: initial,
  isOwnCharacter,
  actor,
  source,
  onChange,
  className,
}: FollowButtonProps) {
  const t = useTranslations("Social.follow");
  const [following, setFollowing] = useState(initial);
  const [hovering, setHovering] = useState(false);
  const [pending, startTransition] = useTransition();
  const queryClient = useQueryClient();
  const state = followButtonState({ isOwnCharacter, following, hovering });
  const base =
    "inline-flex h-11 min-w-[112px] shrink-0 items-center justify-center rounded-full px-5 text-[14px] transition-colors cursor-pointer disabled:opacity-60";

  if (state === "you") {
    return (
      <span className={cn(base, "cursor-default", STYLE.you, className)}>
        {t("you")}
      </span>
    );
  }

  if (!actor.signedIn) {
    return (
      <Link
        href={`/login?callbackUrl=${encodeURIComponent(
          typeof window === "undefined" ? "/" : window.location.pathname,
        )}`}
        className={cn(base, STYLE.follow, className)}
      >
        {t("follow")}
      </Link>
    );
  }

  const toggle = () => {
    if (!actor.active) {
      toast.error(t("needCharacter"));
      return;
    }
    const next = !following;
    setFollowing(next);
    startTransition(async () => {
      const response = await fetch(
        `/api/character/${encodeURIComponent(name)}/follow`,
        {
          method: next ? "POST" : "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ asCharacterId: actor.active?.id ?? null }),
        },
      ).catch(() => null);
      if (!response?.ok) {
        setFollowing(!next);
        toast.error(t("error"));
        return;
      }
      if (next)
        track("character_followed", { source, target_verified: verified });
      else track("character_unfollowed", { source });
      onChange?.(next);
      queryClient.invalidateQueries({ queryKey: ["social"] });
    });
  };

  return (
    <button
      type="button"
      disabled={pending}
      aria-pressed={following}
      onClick={toggle}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onFocus={() => setHovering(true)}
      onBlur={() => setHovering(false)}
      className={cn(base, STYLE[state], className)}
    >
      {t(state)}
    </button>
  );
}

/** "Seguindo como X · trocar": picks which of the user's characters follows. */
export function FollowAsSwitcher({
  actor,
  onSwitch,
}: {
  actor: FollowActor;
  onSwitch: (character: { id: string; name: string }) => void;
}) {
  const t = useTranslations("Social.follow");
  if (!actor.signedIn || !actor.active) return null;
  const active = actor.active;
  return (
    <p className="text-[13px] text-ink-3">
      {t("followingAs", { name: active.name })}
      {actor.characters.length > 1 && (
        <>
          {" · "}
          <DropdownMenu>
            <DropdownMenuTrigger className="cursor-pointer text-brand-text underline-offset-2 hover:underline">
              {t("switch")}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {actor.characters.map((character) => (
                <DropdownMenuItem
                  key={character.id}
                  onSelect={() => {
                    track("follow_as_switched");
                    onSwitch(character);
                  }}
                >
                  {character.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      )}
    </p>
  );
}
