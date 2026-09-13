"use client";

import {
  Calculator,
  Compass,
  GearSix,
  HandHeart,
  House,
  List,
  type Icon as PhosphorIcon,
  Scales,
  Shield,
  SignIn,
  SignOut,
  Sword,
  Wallet,
  Wrench,
  X,
} from "@phosphor-icons/react";
import { Avatar, AvatarFallback, AvatarImage, Button } from "@tibiarise/ui";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Drawer } from "vaul";
import { signInGoogleAction } from "@/app/actions/auth.action";
import { Link } from "@/i18n/routing";
import { getLoginCallbackUrl } from "@/lib/safe-redirect";
import { cn } from "@/lib/utils";
import { LanguageSelector } from "../language-selector/language-selector";
import { PwaInstallButton } from "../pwa/pwa-install-button";
import { SwitchTheme } from "../utils/switch-theme";

export function MobileBottomDock() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const tSidebar = useTranslations("Sidebar");
  const tGeneral = useTranslations();
  const tMobileNav = useTranslations("MobileNav");

  const [toolsOpen, setToolsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const lastScrollY = useRef(0);

  useEffect(() => {
    let ticking = false;
    const SCROLL_THRESHOLD = 8; // ignore sub-pixel/rubber-band jitter (iOS overscroll)

    const evaluateScroll = () => {
      ticking = false;
      // Clamp negative values from iOS/Android overscroll bounce.
      const currentScrollY = Math.max(0, window.scrollY);
      const delta = currentScrollY - lastScrollY.current;

      if (currentScrollY <= 10) {
        setIsVisible(true);
      } else if (delta > SCROLL_THRESHOLD) {
        // Scrolling down past the threshold — hide the dock.
        setIsVisible(false);
      } else if (delta < -SCROLL_THRESHOLD) {
        // Scrolling up past the threshold — reveal the dock.
        setIsVisible(true);
      }
      lastScrollY.current = currentScrollY;
    };

    const handleScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(evaluateScroll);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Active status triggers
  const isHomeActive =
    pathname === "/en" ||
    pathname === "/pt" ||
    pathname === "/" ||
    pathname.endsWith("/(public)");
  const isWorldActive = pathname.includes("/world");
  const isToolsActive = pathname.includes("/tools");

  return (
    <div className="lg:hidden">
      {/* Permanent Floating Dock Capsule */}
      <nav
        className={cn(
          "fixed bottom-5 left-0 right-0 mx-auto w-[90%] max-w-sm h-16 bg-paper-2 rounded-full border border-border/50 z-50 flex items-center justify-around px-4 transition-all duration-300 motion-reduce:transition-none",
          isVisible
            ? "translate-y-0 opacity-100"
            : "translate-y-24 opacity-0 pointer-events-none",
        )}
      >
        {/* Home Option */}
        <Link
          href="/"
          className={cn(
            "flex flex-col items-center justify-center gap-1 w-12 h-12 rounded-full transition-all duration-300",
            isHomeActive ? "text-sage" : "text-ink",
          )}
        >
          <House size={20} />
          <span className="text-[9px] font-medium">{tMobileNav("home")}</span>
        </Link>

        {/* World Option */}
        <Link
          href="/world"
          className={cn(
            "flex flex-col items-center justify-center gap-1 w-12 h-12 rounded-full transition-all duration-300",
            isWorldActive ? "text-sage" : "text-ink",
          )}
        >
          <Compass size={20} />
          <span className="text-[9px] font-medium">{tMobileNav("world")}</span>
        </Link>

        {/* Tools Trigger */}
        <button
          type="button"
          onClick={() => setToolsOpen(true)}
          className={cn(
            "appearance-none flex flex-col items-center justify-center gap-1 w-12 h-12 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage focus-visible:ring-offset-1 bg-transparent border-none cursor-pointer",
            isToolsActive || toolsOpen ? "text-sage" : "text-ink",
          )}
        >
          <Wrench size={20} />
          <span className="text-[9px] font-medium">{tMobileNav("tools")}</span>
        </button>

        {/* Menu / Profile Trigger */}
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className={cn(
            "appearance-none flex flex-col items-center justify-center gap-1 w-12 h-12 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage focus-visible:ring-offset-1 bg-transparent border-none cursor-pointer",
            menuOpen ? "text-sage" : "text-ink",
          )}
        >
          {session ? (
            <div className="relative">
              <Avatar className="w-5 h-5 border border-border/50">
                <AvatarImage
                  src={session.user?.image || ""}
                  alt={session.user?.name || ""}
                />
                <AvatarFallback className="bg-sage-light text-sage font-mono text-[8px] font-medium">
                  {session?.user?.name?.charAt(0)}
                </AvatarFallback>
              </Avatar>
              <span className="absolute bottom-0 right-0 w-1.5 h-1.5 bg-success rounded-full ring-1 ring-background" />
            </div>
          ) : (
            <List size={20} />
          )}
          <span className="text-[9px] font-medium">{tMobileNav("menu")}</span>
        </button>
      </nav>

      {/* ============================================
          TOOLS DRAWER (Slide Up)
          ============================================ */}
      <Drawer.Root open={toolsOpen} onOpenChange={setToolsOpen}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 bg-black/60 z-50" />
          <Drawer.Content className="fixed bottom-0 left-0 right-0 max-h-[85vh] bg-popover border-t border-border/50 rounded-t-xl flex flex-col z-50 focus:outline-none outline-none">
            {/* Grab Handle */}
            <div className="mx-auto w-12 h-1.5 bg-border rounded-full my-4" />

            <div className="flex justify-between items-center px-6 pb-2 border-b border-border/50">
              <Drawer.Title className="text-lg font-medium font-sans text-foreground">
                {tMobileNav("toolsDrawer.title")}
              </Drawer.Title>
              <Button
                type="button"
                onClick={() => setToolsOpen(false)}
                aria-label={tMobileNav("toolsDrawer.close")}
                className="w-8 h-8 rounded-full bg-paper-3 flex items-center justify-center text-ink"
              >
                <X size={16} />
              </Button>
            </div>

            {/* List of tools */}
            <div className="p-6 overflow-y-auto space-y-4 max-h-[60vh]">
              <div className="grid grid-cols-2 gap-4">
                <MobileToolLink
                  icon={Calculator}
                  title={tMobileNav("toolCards.lootSplit")}
                  desc={tMobileNav("toolCards.lootSplitDesc")}
                  href="/tools/loot-split"
                  onClick={() => setToolsOpen(false)}
                />
                <MobileToolLink
                  icon={Sword}
                  title={tMobileNav("toolCards.compare")}
                  desc={tMobileNav("toolCards.compareDesc")}
                  href="/tools/compare-characters"
                  onClick={() => setToolsOpen(false)}
                />
                <MobileToolLink
                  icon={Compass}
                  title={tMobileNav("toolCards.charmFinder")}
                  desc={tMobileNav("toolCards.charmFinderDesc")}
                  href="/tools/charm-finder"
                  onClick={() => setToolsOpen(false)}
                />
                <MobileToolLink
                  icon={Scales}
                  title={tMobileNav("toolCards.simulator")}
                  desc={tMobileNav("toolCards.simulatorDesc")}
                  href="/tools/experience-simulator"
                  onClick={() => setToolsOpen(false)}
                />
              </div>

              <div className="border-t border-border/50 pt-4">
                <Link
                  href="/support"
                  onClick={() => setToolsOpen(false)}
                  className="flex items-center gap-3 p-4 rounded-xl bg-paper-3 border border-border/50 text-sm font-medium hover:bg-paper-4 text-foreground"
                >
                  <HandHeart className="text-sage" size={20} />
                  <div>
                    <p className="font-bold">{tMobileNav("contribute")}</p>
                    <p className="text-xs text-ink">
                      {tMobileNav("contributeDesc")}
                    </p>
                  </div>
                </Link>
              </div>
            </div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>

      {/* ============================================
          MENU / PROFILE DRAWER (Slide Up)
          ============================================ */}
      <Drawer.Root open={menuOpen} onOpenChange={setMenuOpen}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 bg-black/60 z-50" />
          <Drawer.Content className="fixed bottom-0 left-0 right-0 max-h-[85vh] bg-popover border-t border-border/50 rounded-t-xl flex flex-col z-50 focus:outline-none outline-none">
            {/* Grab Handle */}
            <div className="mx-auto w-12 h-1.5 bg-border rounded-full my-4" />

            {/* Profile info / Login action */}
            <div className="px-6 pb-4 border-b border-border/50">
              {session ? (
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <Avatar className="w-12 h-12 border border-border/50">
                      <AvatarImage
                        src={session.user?.image || ""}
                        alt={session.user?.name || ""}
                      />
                      <AvatarFallback className="bg-sage-light text-sage font-mono text-sm font-medium">
                        {session.user?.name?.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="absolute bottom-0 right-0 w-3 h-3 bg-success rounded-full ring-2 ring-popover" />
                  </div>
                  <div>
                    <h3 className="font-bold text-foreground">
                      {session.user?.name}
                    </h3>
                    <p className="text-xs text-ink">{session.user?.email}</p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3 py-2 text-center">
                  <h3 className="font-bold text-lg text-foreground">
                    {tMobileNav("drawer.welcomeTitle")}
                  </h3>
                  <p className="text-xs text-ink max-w-xs mx-auto">
                    {tMobileNav("drawer.welcomeDescription")}
                  </p>
                  <Button
                    onClick={() => {
                      setMenuOpen(false);
                      signInGoogleAction(getLoginCallbackUrl());
                    }}
                    variant="default"
                    className="w-full flex gap-2 justify-center text-xs"
                  >
                    <SignIn size={16} />
                    {tMobileNav("drawer.signIn")}
                  </Button>
                  <p className="text-[10px] text-ink/60 leading-normal pt-1 max-w-xs mx-auto">
                    {tGeneral.rich("LoginConsent", {
                      terms: (chunks) => (
                        <Link
                          href="/terms"
                          onClick={() => setMenuOpen(false)}
                          className="underline hover:text-sage transition-colors"
                        >
                          {chunks}
                        </Link>
                      ),
                      privacy: (chunks) => (
                        <Link
                          href="/privacy"
                          onClick={() => setMenuOpen(false)}
                          className="underline hover:text-sage transition-colors"
                        >
                          {chunks}
                        </Link>
                      ),
                    })}
                  </p>
                </div>
              )}
            </div>

            {/* Content items */}
            <div className="p-6 overflow-y-auto space-y-6 max-h-[55vh]">
              {/* Private Dashboard Section */}
              {session && (
                <div className="space-y-2">
                  <h4 className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink/50 font-medium mb-3">
                    {tSidebar("title")}
                  </h4>
                  <div className="grid grid-cols-2 gap-3">
                    <MobileMenuLink
                      icon={Sword}
                      title={tSidebar("links.characters")}
                      href="/dashboard/characters"
                      onClick={() => setMenuOpen(false)}
                      active={pathname.includes("/characters")}
                    />
                    <MobileMenuLink
                      icon={Wallet}
                      title={tSidebar("links.profitManager")}
                      href="/dashboard/profit-manager"
                      onClick={() => setMenuOpen(false)}
                      active={pathname.includes("/profit-manager")}
                    />
                    <MobileMenuLink
                      icon={Shield}
                      title={tSidebar("links.partyTracker")}
                      href="/dashboard/party"
                      onClick={() => setMenuOpen(false)}
                      active={
                        pathname.includes("/party") &&
                        pathname.includes("/dashboard")
                      }
                    />
                    <MobileMenuLink
                      icon={GearSix}
                      title={tSidebar("links.settings")}
                      href="/dashboard/settings"
                      onClick={() => setMenuOpen(false)}
                      active={pathname.includes("/settings")}
                    />
                  </div>
                </div>
              )}

              {/* Preferences: Language and Theme */}
              <div className="space-y-3 border-t border-border/50 pt-4">
                <h4 className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink/50 font-medium">
                  {tMobileNav("drawer.preferences")}
                </h4>
                <div className="flex items-center justify-between p-3 rounded-xl bg-paper-3 border border-border/50">
                  <span className="text-sm font-medium text-foreground">
                    {tMobileNav("drawer.language")}
                  </span>
                  <div className="scale-95 origin-right">
                    <LanguageSelector />
                  </div>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-paper-3 border border-border/50">
                  <span className="text-sm font-medium text-foreground">
                    {tMobileNav("drawer.theme")}
                  </span>
                  <SwitchTheme />
                </div>

                <PwaInstallButton
                  variant="outline"
                  className="w-full justify-center py-3 text-sm rounded-xl"
                />
              </div>

              {/* Log out option */}
              {session && (
                <div className="border-t border-border/50 pt-4">
                  <Button
                    onClick={() => {
                      setMenuOpen(false);
                      signOut();
                    }}
                    variant="ghost"
                    className="w-full justify-center text-destructive hover:bg-destructive/10 border border-destructive/10 rounded-xl py-6 flex gap-2"
                  >
                    <SignOut size={16} />
                    {tMobileNav("drawer.signOut")}
                  </Button>
                </div>
              )}
            </div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    </div>
  );
}

interface MobileToolLinkProps {
  icon: PhosphorIcon;
  title: string;
  desc: string;
  href: string;
  onClick: () => void;
}

function MobileToolLink({
  icon: Icon,
  title,
  desc,
  href,
  onClick,
}: MobileToolLinkProps) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex flex-col gap-2 p-4 rounded-xl bg-paper-3 border border-border/50 text-left hover:bg-paper-4 transition-colors"
    >
      <div className="w-9 h-9 rounded-xl bg-sage-light flex items-center justify-center text-sage">
        <Icon size={18} />
      </div>
      <div>
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="text-[10px] text-ink mt-0.5 line-clamp-2">{desc}</p>
      </div>
    </Link>
  );
}

interface MobileMenuLinkProps {
  icon: PhosphorIcon;
  title: string;
  href: string;
  onClick: () => void;
  active: boolean;
}

function MobileMenuLink({
  icon: Icon,
  title,
  href,
  onClick,
  active,
}: MobileMenuLinkProps) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 p-4 rounded-xl border text-sm font-medium transition-all duration-300",
        active
          ? "bg-sage-light border-sage text-sage font-medium"
          : "bg-paper-3 border-border/50 text-ink hover:text-foreground hover:bg-paper-4",
      )}
    >
      <Icon size={18} className={active ? "text-sage" : "text-ink"} />
      <span className="truncate">{title}</span>
    </Link>
  );
}
