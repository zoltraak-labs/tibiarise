"use client";

import {
  Compass,
  GearSix,
  HandHeart,
  House,
  type Icon as PhosphorIcon,
  Shield,
  SignIn,
  SignOut,
  Sword,
  Wallet,
  Wrench,
} from "@phosphor-icons/react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Button,
  Logo,
} from "@tibiarise/ui";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { signInGoogleAction } from "@/app/actions/auth.action";
import { Link } from "@/i18n/routing";
import { getLoginCallbackUrl } from "@/lib/safe-redirect";
import { cn } from "@/lib/utils";
import { LanguageSelector } from "../language-selector/language-selector";
import { PwaInstallButton } from "../pwa/pwa-install-button";
import { SwitchTheme } from "../utils/switch-theme";

export function DesktopSidebar() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const t = useTranslations("Header");
  const tSidebar = useTranslations("Sidebar");
  const tGeneral = useTranslations();

  const isHomeActive =
    pathname === "/en" ||
    pathname === "/pt" ||
    pathname === "/" ||
    pathname.endsWith("/(public)");
  const isWorldActive = pathname.includes("/world");
  const isToolsActive = pathname.includes("/tools");
  const isSupportActive = pathname.includes("/support");

  const isCharactersActive = pathname.includes("/characters");
  const isProfitActive = pathname.includes("/profit-manager");
  const isPartyActive =
    pathname.includes("/party") && pathname.includes("/dashboard");
  const isSettingsActive = pathname.includes("/settings");

  const initials = session?.user?.name
    ? session.user.name
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "U";

  return (
    <aside className="w-[220px] h-dvh fixed top-0 left-0 flex flex-col bg-sidebar border-r border-border/50 z-40 select-none">
      {/* Brand Logo */}
      <div className="px-[18px] py-5 border-b border-border/50 flex items-center gap-2.5">
        <Link href="/" className="flex items-center gap-2.5">
          <Logo />
        </Link>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto scrollbar-none">
        {/* Public section */}
        <div className="px-[18px] pt-4 pb-1.5 font-mono text-[9px] tracking-[0.12em] uppercase text-ink/50 font-medium">
          {tSidebar("publicSectionTitle")}
        </div>
        <nav className="px-0">
          <SidebarNavItem
            icon={House}
            title={t("nav.search") || "Home Search"}
            href="/"
            active={isHomeActive}
          />
          <SidebarNavItem
            icon={Compass}
            title={t("nav.experienceByWorld") || "Rankings"}
            href="/world"
            active={isWorldActive}
          />
          <SidebarNavItem
            icon={Wrench}
            title={t("nav.tools") || "Tools"}
            href="/tools"
            active={isToolsActive}
          />
          <SidebarNavItem
            icon={HandHeart}
            title={t("nav.contribute") || "Support"}
            href="/support"
            active={isSupportActive}
          />
        </nav>

        {/* User dashboard section */}
        <div className="px-[18px] pt-4 pb-1.5 font-mono text-[9px] tracking-[0.12em] uppercase text-ink/50 font-medium">
          {tSidebar("title") || "User Hub"}
        </div>
        {session ? (
          <nav className="px-0">
            <SidebarNavItem
              icon={Sword}
              title={tSidebar("links.characters") || "Characters"}
              href="/dashboard/characters"
              active={isCharactersActive}
            />
            <SidebarNavItem
              icon={Wallet}
              title={tSidebar("links.profitManager") || "Profit Manager"}
              href="/dashboard/profit-manager"
              active={isProfitActive}
            />
            <SidebarNavItem
              icon={Shield}
              title={tSidebar("links.partyTracker") || "Party Tracker"}
              href="/dashboard/party"
              active={isPartyActive}
            />
            <SidebarNavItem
              icon={GearSix}
              title={tSidebar("links.settings") || "Settings"}
              href="/dashboard/settings"
              active={isSettingsActive}
            />
          </nav>
        ) : (
          <div className="mx-3 my-2 p-3 rounded-lg bg-muted/30 border border-border/50 text-center space-y-2.5">
            <p className="text-xs text-ink leading-relaxed">
              {tSidebar("loginPrompt")}
            </p>
            <Button
              onClick={() => signInGoogleAction(getLoginCallbackUrl())}
              variant="default"
              size="sm"
              className="w-full flex gap-2 justify-center text-xs h-8"
            >
              <SignIn size={13} />
              {tSidebar("loginButton")}
            </Button>
            <p className="text-[10px] text-ink/60 leading-normal">
              {tGeneral.rich("LoginConsent", {
                terms: (chunks) => (
                  <Link
                    href="/terms"
                    className="underline hover:text-primary transition-colors"
                  >
                    {chunks}
                  </Link>
                ),
                privacy: (chunks) => (
                  <Link
                    href="/privacy"
                    className="underline hover:text-primary transition-colors"
                  >
                    {chunks}
                  </Link>
                ),
              })}
            </p>
          </div>
        )}
      </div>

      {/* Footer: user + controls */}
      <div className="border-t border-border/50">
        <div className="px-[18px] py-1">
          <PwaInstallButton
            variant="subtle"
            className="w-full justify-center py-2"
          />
        </div>

        {session && (
          <div className="px-[18px] py-3.5 flex items-center gap-2.5">
            <div className="relative flex-shrink-0">
              <Avatar className="w-7 h-7 border-[1.5px] border-sage-mid">
                <AvatarImage
                  src={session.user?.image || ""}
                  alt={session.user?.name || "Avatar"}
                />
                <AvatarFallback className="bg-sage-light text-sage font-mono text-[10px] font-medium">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <span className="absolute bottom-0 right-0 w-2 h-2 bg-success rounded-full ring-1 ring-sidebar" />
            </div>
            <div className="flex flex-col min-w-0 flex-1">
              <span className="text-xs font-medium text-foreground truncate">
                {session.user?.name}
              </span>
              <span className="text-[10px] text-ink truncate font-mono">
                {session.user?.email}
              </span>
            </div>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <LanguageSelector />
              <SwitchTheme />
              <Button
                variant="ghost"
                size="icon"
                className="w-11 h-11 sm:w-9 sm:h-9 rounded-md hover:bg-destructive/10 hover:text-destructive text-ink/60 transition-colors"
                onClick={() => signOut()}
                aria-label="Logout"
              >
                <SignOut size={13} />
              </Button>
            </div>
          </div>
        )}
        {!session && (
          <div className="px-[18px] py-3 flex items-center justify-between">
            <LanguageSelector />
            <SwitchTheme />
          </div>
        )}
      </div>
    </aside>
  );
}

interface SidebarNavItemProps {
  icon: PhosphorIcon;
  title: string;
  href: string;
  active: boolean;
}

function SidebarNavItem({
  icon: Icon,
  title,
  href,
  active,
}: SidebarNavItemProps) {
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-2.5 px-[18px] py-2.5 text-[13px] transition-colors duration-100 border-l-2",
        active
          ? "text-sage border-l-sage bg-sage-light font-medium"
          : "text-ink border-l-transparent hover:text-foreground hover:bg-muted/30",
      )}
    >
      <Icon
        size={14}
        className={cn(
          "shrink-0 transition-colors",
          active ? "text-sage opacity-100" : "opacity-55",
        )}
      />
      <span className="truncate">{title}</span>
    </Link>
  );
}
