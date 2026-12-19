"use client";

import { MagnifyingGlass } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import {
  ActiveIndicator,
  Button,
  Logo,
  ProfileFrame,
  VocationAvatar,
} from "@tibiarise/ui";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link, usePathname, useRouter } from "@/i18n/routing";
import { getLoginHref } from "@/lib/safe-redirect";
import { cn } from "@/lib/utils";
import type { CharacterData } from "@/models/character-data.model";
import { getCharacterData } from "@/queries/character-data.queries";
import { useGetUserCharacters } from "@/queries/user-data.query";
import { calculateBadges, frameTierOf } from "@/utils/calculate-badges";
import { LanguageSelector } from "../language-selector/language-selector";
import { SwitchTheme } from "../utils/switch-theme";
import { CommandPalette } from "./command-palette";

export const NAV_ITEMS = [
  { href: "/", key: "explore", isActive: (path: string) => path === "/" },
  {
    href: "/world",
    key: "rankings",
    isActive: (path: string) => path.startsWith("/world"),
  },
  {
    href: "/tools",
    key: "arsenal",
    isActive: (path: string) => path.startsWith("/tools"),
  },
  {
    href: "/streamers",
    key: "streamers",
    isActive: (path: string) => path.startsWith("/streamers"),
  },
  {
    href: "/dashboard",
    key: "account",
    isActive: (path: string) => path.startsWith("/dashboard"),
  },
] as const;

/**
 * Frame tier and photo of the user's first tracked character. Reuses the
 * character page query (same key), so visiting the profile warms it.
 */
function useAccountCharacter(email: string) {
  const { data: characters } = useGetUserCharacters(email);
  const first = Array.isArray(characters) ? characters[0] : undefined;
  const name = first?.name?.toLowerCase();
  const { data } = useQuery<CharacterData>({
    queryKey: ["character", name, 1],
    queryFn: () => getCharacterData(String(name), 1),
    enabled: !!name,
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });

  const tier = data ? frameTierOf(calculateBadges(data)) : "none";

  return {
    name: first?.name,
    vocation: first?.vocation ?? data?.character.vocation,
    photoUrl: data?.character.images?.avatarUrl ?? null,
    tier,
  };
}

/** Account shortcut: the user's first tracked character inside its frame. */
function AccountAvatar({ email }: { email: string }) {
  const t = useTranslations("TopNav");
  const character = useAccountCharacter(email);

  return (
    <Link
      href="/dashboard"
      aria-label={t("nav.account")}
      className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
    >
      <ProfileFrame tier={character.tier} size={44}>
        <VocationAvatar
          vocation={character.vocation}
          name={character.name}
          photoUrl={character.photoUrl}
          size="fill"
        />
      </ProfileFrame>
    </Link>
  );
}

/** "⌘K" on Apple platforms, "Ctrl K" elsewhere (decided after mount). */
function useShortcutLabel() {
  const [label, setLabel] = useState("⌘K");
  useEffect(() => {
    const platform =
      (navigator as Navigator & { userAgentData?: { platform?: string } })
        .userAgentData?.platform ?? navigator.platform;
    if (!/mac|iphone|ipad|ipod/i.test(platform)) setLabel("Ctrl K");
  }, []);
  return label;
}

/**
 * App top bar (spec §2.1): logo, pill navigation, character search that
 * opens the ⌘K palette, theme switch and the framed account avatar.
 * Below `lg` it collapses to logo + search; the bottom dock takes over the
 * navigation.
 */
export function TopNav() {
  const t = useTranslations("TopNav");
  const { data: session } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const shortcut = useShortcutLabel();
  // This page has its own name field. The wide header search looks like the
  // same control and sends the name to a profile instead of the year.
  const quietSearch = pathname.startsWith("/retrospectibia");

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Autofill and password managers send keydown events without a key.
      if (
        event.key?.toLowerCase() === "k" &&
        (event.metaKey || event.ctrlKey)
      ) {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <header className="sticky top-0 z-40 w-full bg-background/90 backdrop-blur pwa-safe-top">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:inline-flex focus:h-11 focus:items-center focus:rounded-full focus:bg-brand focus:px-5 focus:text-sm focus:font-medium focus:text-[#0d0e10]"
      >
        {t("skipToContent")}
      </a>
      <div className="mx-auto flex max-w-[1200px] items-center gap-3 px-4 py-3 sm:px-8 lg:gap-5 lg:py-5">
        <Link
          href="/"
          aria-label={t("homeLabel")}
          className="shrink-0 rounded-[12px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
        >
          <Logo size={24} />
        </Link>

        <nav
          aria-label={t("navLabel")}
          className="relative hidden shrink-0 items-center gap-0.5 rounded-full bg-paper-2 p-1 shadow-[var(--shadow)] lg:flex"
        >
          <ActiveIndicator className="bg-paper-3" />
          {NAV_ITEMS.map((item) => {
            const active = item.isActive(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  // after: keeps a 44px tall hit area inside the 44px pill.
                  "press relative inline-flex h-9 items-center whitespace-nowrap rounded-full px-3.5 text-sm after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
                  active ? "font-medium text-ink" : "text-ink-2 hover:text-ink",
                )}
              >
                {t(`nav.${item.key}`)}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2.5">
          {/* Phones: icon only. */}
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label={t("searchPlaceholder")}
            aria-keyshortcuts="Meta+K Control+K"
            className={cn(
              "inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-paper-2 text-ink shadow-[var(--shadow)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
              quietSearch ? "flex" : "lg:hidden",
            )}
          >
            <MagnifyingGlass size={16} aria-hidden="true" />
          </button>

          {/* Desktop: search pill with the shortcut hint. */}
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-keyshortcuts="Meta+K Control+K"
            className={cn(
              "hidden h-11 min-w-0 flex-[0_1_320px] items-center gap-2.5 rounded-full bg-paper-2 pl-4 pr-2 text-sm text-ink-2 shadow-[var(--shadow)] transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand lg:flex",
              quietSearch && "lg:hidden",
            )}
          >
            <MagnifyingGlass
              size={16}
              aria-hidden="true"
              className="shrink-0"
            />
            <span className="min-w-0 flex-1 truncate text-left">
              {t("searchPlaceholder")}
            </span>
            <kbd className="shrink-0 rounded-full bg-paper-3 px-2 py-[3px] font-mono text-[11px] text-ink-2">
              {shortcut}
            </kbd>
          </button>

          <div className="hidden shrink-0 items-center gap-2.5 lg:flex">
            <LanguageSelector />
            <SwitchTheme />
            {session ? (
              session.user?.email ? (
                <AccountAvatar email={session.user.email} />
              ) : null
            ) : (
              <Button onClick={() => router.push(getLoginHref())}>
                {t("login")}
              </Button>
            )}
          </div>
        </div>
      </div>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </header>
  );
}
