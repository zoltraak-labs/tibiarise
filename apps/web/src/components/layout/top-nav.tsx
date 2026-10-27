"use client";

import { MagnifyingGlass } from "@phosphor-icons/react";
import { Button, Logo } from "@tibiarise/ui";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { signInGoogleAction } from "@/app/actions/auth.action";
import { Link, usePathname } from "@/i18n/routing";
import { getLoginCallbackUrl } from "@/lib/safe-redirect";
import { cn } from "@/lib/utils";
import { ProfileActions } from "../header/profile-actions";
import { LanguageSelector } from "../language-selector/language-selector";
import { SwitchTheme } from "../utils/switch-theme";
import { CommandPalette } from "./command-palette";

const NAV_ITEMS = [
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
    href: "/dashboard",
    key: "account",
    isActive: (path: string) => path.startsWith("/dashboard"),
  },
] as const;

/**
 * Desktop top bar: brand, pill navigation, ⌘K search, theme and account.
 * Hidden below `lg`; phones keep the bottom dock.
 */
export function TopNav() {
  const t = useTranslations("TopNav");
  const { data: session } = useSession();
  const pathname = usePathname();
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <header className="sticky top-0 z-40 hidden w-full bg-background/90 backdrop-blur lg:block">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-6 px-8">
        <Link href="/" aria-label="TibiaRise" className="shrink-0">
          <Logo />
        </Link>

        <nav aria-label="Principal" className="flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const active = item.isActive(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-9 items-center rounded-full px-4 text-sm font-medium transition-colors",
                  active
                    ? "bg-paper-3 text-ink"
                    : "text-ink-2 hover:bg-paper-3 hover:text-ink",
                )}
              >
                {t(`nav.${item.key}`)}
              </Link>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          className="ml-auto flex h-10 w-72 items-center gap-2 rounded-full bg-paper-3 px-4 text-sm text-ink-3 transition-colors hover:text-ink"
        >
          <MagnifyingGlass size={16} aria-hidden="true" />
          <span className="flex-1 text-left">{t("searchPlaceholder")}</span>
          <kbd className="rounded-md border border-border px-1.5 font-mono text-[11px]">
            ⌘K
          </kbd>
        </button>

        <div className="flex items-center gap-2">
          <LanguageSelector />
          <SwitchTheme />
          {session ? (
            <ProfileActions />
          ) : (
            <Button
              onClick={() => signInGoogleAction(getLoginCallbackUrl())}
              size="sm"
            >
              {t("login")}
            </Button>
          )}
        </div>
      </div>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </header>
  );
}
