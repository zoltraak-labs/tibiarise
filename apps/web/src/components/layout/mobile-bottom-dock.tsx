"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { Drawer } from "vaul";
import {
  House,
  Compass,
  Wrench,
  List,
  SignIn,
  SignOut,
  Sword,
  Wallet,
  Shield,
  GearSix,
  X,
  HandHeart,
  Calculator,
  Scales,
  type Icon as PhosphorIcon,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { SwitchTheme } from "../utils/switch-theme";
import { LanguageSelector } from "../language-selector/language-selector";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { Button } from "../ui/button";
import { signInGoogleAction } from "@/app/actions/auth.action";
import { signOut } from "next-auth/react";

export function MobileBottomDock() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const t = useTranslations("Header");
  const tSidebar = useTranslations("Sidebar");
  const tGeneral = useTranslations();
  const tMobileNav = useTranslations("MobileNav");

  const [toolsOpen, setToolsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Active status triggers
  const isHomeActive = pathname === "/en" || pathname === "/pt" || pathname === "/" || pathname.endsWith("/(public)");
  const isWorldActive = pathname.includes("/world");
  const isToolsActive = pathname.includes("/tools");

  return (
    <div className="lg:hidden">
      {/* Permanent Floating Dock Capsule */}
      <nav className="fixed bottom-5 left-0 right-0 mx-auto w-[90%] max-w-sm h-16 glass-premium rounded-full border border-white/10 z-50 flex items-center justify-around px-4 shadow-[0_12px_36px_rgba(0,0,0,0.4)]">
        {/* Home Option */}
        <Link
          href="/"
          className={cn(
            "flex flex-col items-center justify-center gap-1 w-12 h-12 rounded-full transition-all duration-300",
            isHomeActive ? "text-primary scale-110" : "text-muted-foreground"
          )}
        >
          <House size={20} />
          <span className="text-[9px] font-bold">{tMobileNav("home")}</span>
        </Link>

        {/* World Option */}
        <Link
          href="/world"
          className={cn(
            "flex flex-col items-center justify-center gap-1 w-12 h-12 rounded-full transition-all duration-300",
            isWorldActive ? "text-primary scale-110" : "text-muted-foreground"
          )}
        >
          <Compass size={20} />
          <span className="text-[9px] font-bold">{tMobileNav("world")}</span>
        </Link>

        {/* Tools Trigger */}
        <button
          onClick={() => setToolsOpen(true)}
          className={cn(
            "flex flex-col items-center justify-center gap-1 w-12 h-12 rounded-full transition-all duration-300 outline-none",
            isToolsActive || toolsOpen ? "text-primary scale-110" : "text-muted-foreground"
          )}
        >
          <Wrench size={20} />
          <span className="text-[9px] font-bold">{tMobileNav("tools")}</span>
        </button>

        {/* Menu / Profile Trigger */}
        <button
          onClick={() => setMenuOpen(true)}
          className={cn(
            "flex flex-col items-center justify-center gap-1 w-12 h-12 rounded-full transition-all duration-300 outline-none",
            menuOpen ? "text-primary scale-110" : "text-muted-foreground"
          )}
        >
          {session ? (
            <div className="relative">
              <Avatar className="w-5 h-5 border border-primary/20">
                <AvatarImage src={session.user?.image || ""} alt={session.user?.name || ""} />
                <AvatarFallback className="bg-primary/20 text-primary text-[8px] font-black">
                  {session.user?.name?.charAt(0)}
                </AvatarFallback>
              </Avatar>
              <span className="absolute bottom-0 right-0 w-1.5 h-1.5 bg-success rounded-full ring-1 ring-background" />
            </div>
          ) : (
            <List size={20} />
          )}
          <span className="text-[9px] font-bold">{tMobileNav("menu")}</span>
        </button>
      </nav>

      {/* ============================================
          TOOLS DRAWER (Slide Up)
          ============================================ */}
      <Drawer.Root open={toolsOpen} onOpenChange={setToolsOpen}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50" />
          <Drawer.Content className="fixed bottom-0 left-0 right-0 max-h-[85vh] bg-popover border-t border-white/5 rounded-t-[2rem] flex flex-col z-50 focus:outline-none outline-none">
            {/* Grab Handle */}
            <div className="mx-auto w-12 h-1.5 bg-white/10 rounded-full my-4" />
            
            <div className="flex justify-between items-center px-6 pb-2 border-b border-white/5">
              <Drawer.Title className="text-lg font-bold font-heading text-foreground">
                {tMobileNav("toolsDrawer.title")}
              </Drawer.Title>
              <button 
                onClick={() => setToolsOpen(false)}
                className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-muted-foreground"
              >
                <X size={16} />
              </button>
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

              <div className="border-t border-white/5 pt-4">
                <Link
                  href="/support"
                  onClick={() => setToolsOpen(false)}
                  className="flex items-center gap-3 p-4 rounded-2xl bg-white/5 border border-white/5 text-sm font-medium hover:bg-white/10 text-foreground"
                >
                  <HandHeart className="text-primary" size={20} />
                  <div>
                    <p className="font-bold">{tMobileNav("contribute")}</p>
                    <p className="text-xs text-muted-foreground">{tMobileNav("contributeDesc")}</p>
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
          <Drawer.Overlay className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50" />
          <Drawer.Content className="fixed bottom-0 left-0 right-0 max-h-[85vh] bg-popover border-t border-white/5 rounded-t-[2rem] flex flex-col z-50 focus:outline-none outline-none">
            {/* Grab Handle */}
            <div className="mx-auto w-12 h-1.5 bg-white/10 rounded-full my-4" />

            {/* Profile info / Login action */}
            <div className="px-6 pb-4 border-b border-white/5">
              {session ? (
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <Avatar className="w-12 h-12 border-2 border-primary/20">
                      <AvatarImage src={session.user?.image || ""} alt={session.user?.name || ""} />
                      <AvatarFallback className="bg-primary/20 text-primary text-sm font-bold">
                        {session.user?.name?.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="absolute bottom-0 right-0 w-3 h-3 bg-success rounded-full ring-2 ring-popover pulse-glow" />
                  </div>
                  <div>
                    <h3 className="font-bold text-foreground">{session.user?.name}</h3>
                    <p className="text-xs text-muted-foreground">{session.user?.email}</p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3 py-2 text-center">
                  <h3 className="font-bold text-lg text-foreground">{tMobileNav("drawer.welcomeTitle")}</h3>
                  <p className="text-xs text-muted-foreground max-w-xs mx-auto">
                    {tMobileNav("drawer.welcomeDescription")}
                  </p>
                  <Button
                    onClick={() => {
                      setMenuOpen(false);
                      signInGoogleAction();
                    }}
                    variant="default"
                    className="w-full flex gap-2 justify-center shadow-soft-primary text-xs"
                  >
                    <SignIn size={16} />
                    {tMobileNav("drawer.signIn")}
                  </Button>
                  <p className="text-[10px] text-muted-foreground/60 leading-normal pt-1 max-w-xs mx-auto">
                    {tGeneral.rich("LoginConsent", {
                      terms: (chunks) => (
                        <Link
                          href="/terms"
                          onClick={() => setMenuOpen(false)}
                          className="underline hover:text-primary transition-colors"
                        >
                          {chunks}
                        </Link>
                      ),
                      privacy: (chunks) => (
                        <Link
                          href="/privacy"
                          onClick={() => setMenuOpen(false)}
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

            {/* Content items */}
            <div className="p-6 overflow-y-auto space-y-6 max-h-[55vh]">
              {/* Private Dashboard Section */}
              {session && (
                <div className="space-y-2">
                  <h4 className="text-[10px] font-semibold text-muted-foreground/70 tracking-wide mb-3">
                    {tSidebar("title") || "Dashboard Links"}
                  </h4>
                  <div className="grid grid-cols-2 gap-3">
                    <MobileMenuLink
                      icon={Sword}
                      title={tSidebar("links.characters") || "Characters"}
                      href="/dashboard/characters"
                      onClick={() => setMenuOpen(false)}
                      active={pathname.includes("/characters")}
                    />
                    <MobileMenuLink
                      icon={Wallet}
                      title={tSidebar("links.profitManager") || "Profit Manager"}
                      href="/dashboard/profit-manager"
                      onClick={() => setMenuOpen(false)}
                      active={pathname.includes("/profit-manager")}
                    />
                    <MobileMenuLink
                      icon={Shield}
                      title={tSidebar("links.partyTracker") || "Party Tracker"}
                      href="/dashboard/party"
                      onClick={() => setMenuOpen(false)}
                      active={pathname.includes("/party") && pathname.includes("/dashboard")}
                    />
                    <MobileMenuLink
                      icon={GearSix}
                      title={tSidebar("links.settings") || "Settings"}
                      href="/dashboard/settings"
                      onClick={() => setMenuOpen(false)}
                      active={pathname.includes("/settings")}
                    />
                  </div>
                </div>
              )}

              {/* Preferences: Language and Theme */}
              <div className="space-y-3 border-t border-white/5 pt-4">
                <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                  {tMobileNav("drawer.preferences")}
                </h4>
                <div className="flex items-center justify-between p-3 rounded-2xl bg-white/5 border border-white/5">
                  <span className="text-sm font-medium text-foreground">{tMobileNav("drawer.language")}</span>
                  <div className="scale-95 origin-right">
                    <LanguageSelector />
                  </div>
                </div>

                <div className="flex items-center justify-between p-3 rounded-2xl bg-white/5 border border-white/5">
                  <span className="text-sm font-medium text-foreground">{tMobileNav("drawer.theme")}</span>
                  <SwitchTheme />
                </div>
              </div>

              {/* Log out option */}
              {session && (
                <div className="border-t border-white/5 pt-4">
                  <Button
                    onClick={() => {
                      setMenuOpen(false);
                      signOut();
                    }}
                    variant="ghost"
                    className="w-full justify-center text-destructive hover:bg-destructive/10 border border-destructive/10 rounded-2xl py-6 flex gap-2"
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

function MobileToolLink({ icon: Icon, title, desc, href, onClick }: MobileToolLinkProps) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex flex-col gap-2 p-4 rounded-2xl bg-white/5 border border-white/5 text-left hover:bg-white/10 transition-colors"
    >
      <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
        <Icon size={18} />
      </div>
      <div>
        <p className="text-sm font-bold text-foreground">{title}</p>
        <p className="text-[10px] text-muted-foreground mt-0.5 line-clamp-2">{desc}</p>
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

function MobileMenuLink({ icon: Icon, title, href, onClick, active }: MobileMenuLinkProps) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 p-4 rounded-2xl border text-sm font-medium transition-all duration-300",
        active
          ? "bg-primary/10 border-primary text-primary font-bold shadow-soft-primary"
          : "bg-white/5 border-white/5 text-muted-foreground hover:text-foreground"
      )}
    >
      <Icon size={18} className={active ? "text-primary" : "text-muted-foreground"} />
      <span className="truncate">{title}</span>
    </Link>
  );
}
