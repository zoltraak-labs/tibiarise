"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import Image from "next/image";
import { 
  Home, 
  Compass, 
  Wrench, 
  HeartHandshake, 
  Sword, 
  BadgeDollarSign, 
  Shield, 
  Settings, 
  Users2, 
  LogIn, 
  LogOut 
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SwitchTheme } from "../utils/switch-theme";
import { LanguageSelector } from "../language-selector/language-selector";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { Button } from "../ui/button";
import { signInGoogleAction } from "@/app/actions/auth.action";
import { signOut } from "next-auth/react";
import { motion } from "framer-motion";

export function DesktopSidebar() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const t = useTranslations("Header");
  const tSidebar = useTranslations("Sidebar");
  const tGeneral = useTranslations();

  // Determine active states for public navigation links
  const isHomeActive = pathname === "/en" || pathname === "/pt" || pathname === "/" || pathname.endsWith("/(public)");
  const isWorldActive = pathname.includes("/world");
  const isToolsActive = pathname.includes("/tools");
  const isSupportActive = pathname.includes("/support");

  // Determine active states for private dashboard links
  const isCharactersActive = pathname.includes("/characters");
  const isProfitActive = pathname.includes("/profit-manager");
  const isPartyActive = pathname.includes("/party") && pathname.includes("/dashboard");
  const isSettingsActive = pathname.includes("/settings");

  return (
    <aside className="w-64 h-screen fixed top-0 left-0 flex flex-col glass-premium border-r border-white/5 z-40 select-none">
      {/* Brand Logo Header */}
      <div className="p-6 border-b border-white/5 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 group transition-all duration-300">
          <Image
            src="/logo-dark.svg"
            alt="Tibia Rise Logo"
            width={140}
            height={44}
            className="block dark:hidden transition-transform group-hover:scale-[1.02]"
            priority
          />
          <Image
            src="/logo.svg"
            alt="Tibia Rise Logo"
            width={140}
            height={44}
            className="hidden dark:block transition-transform group-hover:scale-[1.02]"
            priority
          />
        </Link>
      </div>

      {/* Navigation List */}
      <div className="flex-1 overflow-y-auto px-4 py-6 space-y-7 scrollbar-thin">
        {/* Public Portal Section */}
        <div className="space-y-2">
          <h5 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest px-3 mb-3">
            Tibia Rise
          </h5>
          <nav className="space-y-1.5">
            <SidebarNavItem
              icon={Home}
              title={t("nav.search") || "Home Search"}
              href="/"
              active={isHomeActive}
            />
            <SidebarNavItem
              icon={Compass}
              title={t("nav.experienceByWorld") || "World Rankings"}
              href="/world"
              active={isWorldActive}
            />
            <SidebarNavItem
              icon={Wrench}
              title={t("nav.tools") || "Tools Hub"}
              href="/tools"
              active={isToolsActive}
            />
            <SidebarNavItem
              icon={HeartHandshake}
              title={t("nav.contribute") || "Contribute"}
              href="/support"
              active={isSupportActive}
            />
          </nav>
        </div>

        {/* Private Dashboard / Auth Section */}
        <div className="space-y-2">
          <h5 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest px-3 mb-3">
            {tSidebar("title") || "User Hub"}
          </h5>
          {session ? (
            <nav className="space-y-1.5">
              <SidebarNavItem
                icon={Sword}
                title={tSidebar("links.characters") || "Characters"}
                href="/dashboard/characters"
                active={isCharactersActive}
              />
              <SidebarNavItem
                icon={BadgeDollarSign}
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
                icon={Settings}
                title={tSidebar("links.settings") || "Settings"}
                href="/dashboard/settings"
                active={isSettingsActive}
              />
            </nav>
          ) : (
            <div className="p-4 rounded-2xl bg-white/5 border border-white/5 text-center space-y-3">
              <p className="text-xs text-muted-foreground leading-relaxed">
                Connect your account to track your sessions and characters.
              </p>
              <Button
                onClick={() => signInGoogleAction()}
                variant="default"
                size="sm"
                className="w-full flex gap-2 justify-center shadow-soft-primary hover-lift text-xs"
              >
                <LogIn size={14} />
                Login
              </Button>
              <p className="text-[10px] text-muted-foreground/60 leading-normal pt-1">
                {tGeneral.rich("LoginConsent", {
                  terms: (chunks) => (
                    <Link href="/terms" className="underline hover:text-primary transition-colors">
                      {chunks}
                    </Link>
                  ),
                  privacy: (chunks) => (
                    <Link href="/privacy" className="underline hover:text-primary transition-colors">
                      {chunks}
                    </Link>
                  ),
                })}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Footer Controls & User profile */}
      <div className="p-4 border-t border-white/5 space-y-4 bg-black/10">
        {session && (
          <div className="flex items-center justify-between p-2 rounded-xl bg-white/5 border border-white/5">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative">
                <Avatar className="w-9 h-9 border border-primary/20">
                  <AvatarImage src={session.user?.image || ""} alt={session.user?.name || "Avatar"} />
                  <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                    {session.user?.name ? session.user.name.charAt(0).toUpperCase() : "U"}
                  </AvatarFallback>
                </Avatar>
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-success rounded-full ring-2 ring-[#08090E] pulse-glow" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-bold text-foreground truncate max-w-[110px]">
                  {session.user?.name}
                </span>
                <span className="text-[10px] text-muted-foreground truncate max-w-[110px]">
                  {session.user?.email}
                </span>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="w-8 h-8 rounded-lg hover:bg-destructive/10 hover:text-destructive text-muted-foreground transition-colors"
              onClick={() => signOut()}
              aria-label="Logout"
            >
              <LogOut size={14} />
            </Button>
          </div>
        )}

        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-1.5">
            <LanguageSelector />
          </div>
          <SwitchTheme />
        </div>
      </div>
    </aside>
  );
}

interface SidebarNavItemProps {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  title: string;
  href: string;
  active: boolean;
}

function SidebarNavItem({ icon: Icon, title, href, active }: SidebarNavItemProps) {
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition-all duration-300 relative overflow-hidden",
        active
          ? "text-primary font-bold shadow-soft-primary"
          : "text-muted-foreground hover:bg-white/5 hover:text-foreground"
      )}
    >
      {active && (
        <>
          {/* Glowing Active indicator at the left border */}
          <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-3/5 rounded-r-full bg-gradient-to-b from-primary to-secondary shadow-[0_0_8px_var(--primary)]" />
          <motion.span
            layoutId="active-desktop-nav-highlight"
            className="absolute inset-0 bg-primary/5 pointer-events-none -z-10"
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
          />
        </>
      )}
      <Icon
        size={18}
        className={cn("shrink-0 transition-colors z-10", active ? "text-primary" : "text-muted-foreground")}
      />
      <span className="z-10 truncate">{title}</span>
    </Link>
  );
}
