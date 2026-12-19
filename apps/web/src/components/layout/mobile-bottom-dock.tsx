"use client";

import {
  ArrowRight,
  Calculator,
  ChartLineUp,
  Compass,
  HandHeart,
  House,
  List,
  type Icon as PhosphorIcon,
  Scales,
  SignIn,
  SignOut,
  Skull,
  Sparkle,
  Wrench,
  X,
} from "@phosphor-icons/react";
import { Button } from "@tibiarise/ui";
import { signOut, useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Drawer } from "vaul";
import { Link, usePathname, useRouter } from "@/i18n/routing";
import { getLoginHref } from "@/lib/safe-redirect";
import { cn } from "@/lib/utils";
import { LanguageSelector } from "../language-selector/language-selector";
import { PwaInstallButton } from "../pwa/pwa-install-button";
import { SwitchTheme } from "../utils/switch-theme";

const TOOLS = [
  { key: "lootSplit", href: "/tools/loot-split", icon: Calculator },
  { key: "compareCharacters", href: "/tools/compare-characters", icon: Scales },
  { key: "charmFinder", href: "/tools/charm-finder", icon: Sparkle },
  {
    key: "experienceSimulator",
    href: "/tools/experience-simulator",
    icon: ChartLineUp,
  },
  { key: "bossCompanion", href: "/tools/boss-companion", icon: Skull },
] as const;

const ACCOUNT_LINKS = [
  { key: "overview", href: "/dashboard", exact: true },
  { key: "profit", href: "/dashboard/profit-manager" },
  { key: "parties", href: "/dashboard/party" },
  { key: "overlay", href: "/streamers/studio" },
  { key: "settings", href: "/dashboard/settings" },
] as const;

const DRAWER_CONTENT =
  "fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-[28px] bg-paper-2 pb-[env(safe-area-inset-bottom)] text-ink shadow-[var(--shadow-lg)] outline-none";

/**
 * Phone navigation (spec §2.1): a floating pill tab bar with Início, Mundo,
 * Ferramentas and Menu. Ferramentas and Menu open bottom sheets. Hides on
 * scroll down and comes back on scroll up.
 */
export function MobileBottomDock() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations("MobileNav");
  const tNav = useTranslations("TopNav");
  const tTools = useTranslations("ToolsPage");
  const tAccount = useTranslations("Dashboard.Account");
  const tRoot = useTranslations();

  const [toolsOpen, setToolsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const lastScrollY = useRef(0);

  useEffect(() => {
    let ticking = false;
    const SCROLL_THRESHOLD = 8; // ignore iOS overscroll jitter

    const evaluateScroll = () => {
      ticking = false;
      const currentScrollY = Math.max(0, window.scrollY);
      const delta = currentScrollY - lastScrollY.current;
      if (currentScrollY <= 10) setIsVisible(true);
      else if (delta > SCROLL_THRESHOLD) setIsVisible(false);
      else if (delta < -SCROLL_THRESHOLD) setIsVisible(true);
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

  // Keep the dock reachable when focus moves into it from the keyboard.
  const reveal = () => setIsVisible(true);

  const isHome = pathname === "/";
  const isWorld = pathname.startsWith("/world");
  const isTools = pathname.startsWith("/tools");
  const isAccount = pathname.startsWith("/dashboard");

  return (
    <div className="lg:hidden">
      <nav
        aria-label={tNav("navLabel")}
        onFocus={reveal}
        className={cn(
          "fixed inset-x-0 bottom-[max(16px,env(safe-area-inset-bottom))] z-50 mx-auto flex w-[calc(100%-32px)] max-w-sm items-center justify-between gap-1 rounded-full bg-paper-2 p-1.5 shadow-[var(--shadow-lg)] transition-[translate,opacity] duration-300 motion-reduce:transition-none",
          isVisible
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-24 opacity-0",
        )}
      >
        <DockLink href="/" icon={House} label={t("home")} active={isHome} />
        <DockLink
          href="/world"
          icon={Compass}
          label={t("world")}
          active={isWorld}
        />
        <DockButton
          icon={Wrench}
          label={t("tools")}
          active={isTools || toolsOpen}
          expanded={toolsOpen}
          onClick={() => setToolsOpen(true)}
        />
        <DockButton
          icon={List}
          label={t("menu")}
          active={isAccount || menuOpen}
          expanded={menuOpen}
          onClick={() => setMenuOpen(true)}
        />
      </nav>

      {/* Ferramentas */}
      <Drawer.Root open={toolsOpen} onOpenChange={setToolsOpen}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <Drawer.Content className={DRAWER_CONTENT}>
            <SheetHeader
              title={t("toolsDrawer.title")}
              closeLabel={t("toolsDrawer.close")}
              onClose={() => setToolsOpen(false)}
            />
            <Drawer.Description className="sr-only">
              {tTools("tagline")}
            </Drawer.Description>
            <div className="flex flex-col gap-2 overflow-y-auto px-4 pb-6">
              {TOOLS.map((tool) => (
                <SheetLink
                  key={tool.key}
                  href={tool.href}
                  icon={tool.icon}
                  title={tTools(`tools.${tool.key}.title`)}
                  description={tTools(`tools.${tool.key}.description`)}
                  active={pathname.startsWith(tool.href)}
                  onNavigate={() => setToolsOpen(false)}
                />
              ))}
              <Link
                href="/tools"
                onClick={() => setToolsOpen(false)}
                className="mt-1 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-paper-3 px-5 text-sm font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                {tTools("heading")}
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
              <Link
                href="/support"
                onClick={() => setToolsOpen(false)}
                className="flex min-h-11 items-center gap-3 rounded-[18px] px-4 py-3 text-sm text-ink-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <HandHeart size={18} aria-hidden="true" />
                <span>
                  <span className="block font-medium text-ink">
                    {t("contribute")}
                  </span>
                  <span className="block text-xs">{t("contributeDesc")}</span>
                </span>
              </Link>
            </div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>

      {/* Menu */}
      <Drawer.Root open={menuOpen} onOpenChange={setMenuOpen}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <Drawer.Content className={DRAWER_CONTENT}>
            <SheetHeader
              title={t("menu")}
              closeLabel={t("toolsDrawer.close")}
              onClose={() => setMenuOpen(false)}
            />
            <Drawer.Description className="sr-only">
              {t("drawer.preferences")}
            </Drawer.Description>
            <div className="flex flex-col gap-5 overflow-y-auto px-4 pb-6">
              {session ? (
                <section className="flex flex-col gap-2">
                  <div className="px-1">
                    <p className="truncate font-semibold">
                      {session.user?.name}
                    </p>
                    <p className="truncate text-xs text-ink-2">
                      {session.user?.email}
                    </p>
                  </div>
                  <h2 className="sr-only">{t("drawer.account")}</h2>
                  <ul className="flex flex-col gap-1">
                    {ACCOUNT_LINKS.map((link) => {
                      const active =
                        "exact" in link
                          ? pathname === link.href
                          : pathname.startsWith(link.href);
                      return (
                        <li key={link.key}>
                          <Link
                            href={link.href}
                            aria-current={active ? "page" : undefined}
                            onClick={() => setMenuOpen(false)}
                            className={cn(
                              "flex min-h-11 items-center rounded-full px-4 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
                              active
                                ? "bg-paper-3 font-medium text-ink"
                                : "text-ink-2 hover:text-ink",
                            )}
                          >
                            {tAccount(link.key)}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ) : (
                <section className="flex flex-col gap-3 rounded-[24px] bg-paper-3 p-5 text-center">
                  <p className="text-sm text-ink-2">
                    {t("drawer.welcomeDescription")}
                  </p>
                  <Button
                    onClick={() => {
                      setMenuOpen(false);
                      router.push(getLoginHref());
                    }}
                    className="w-full gap-2"
                  >
                    <SignIn size={16} aria-hidden="true" />
                    {t("drawer.signIn")}
                  </Button>
                  <p className="text-[11px] leading-normal text-ink-2">
                    {tRoot.rich("LoginConsent", {
                      terms: (chunks) => (
                        <Link
                          href="/terms"
                          onClick={() => setMenuOpen(false)}
                          className="underline hover:text-ink"
                        >
                          {chunks}
                        </Link>
                      ),
                      privacy: (chunks) => (
                        <Link
                          href="/privacy"
                          onClick={() => setMenuOpen(false)}
                          className="underline hover:text-ink"
                        >
                          {chunks}
                        </Link>
                      ),
                    })}
                  </p>
                </section>
              )}

              <section className="flex flex-col gap-2">
                <h2 className="px-1 text-[13px] font-medium text-ink-2">
                  {t("drawer.preferences")}
                </h2>
                <div className="flex flex-col gap-3 rounded-[24px] bg-paper-3 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm">{t("drawer.theme")}</span>
                    <SwitchTheme variant="segmented" />
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm">{t("drawer.language")}</span>
                    <LanguageSelector />
                  </div>
                </div>
                <PwaInstallButton
                  variant="subtle"
                  className="w-full justify-center"
                />
              </section>

              <nav
                aria-label={t("drawer.legal")}
                className="flex flex-wrap gap-x-4 px-1 text-[13px] text-ink-2"
              >
                <Link
                  href="/terms"
                  onClick={() => setMenuOpen(false)}
                  className="inline-flex min-h-11 items-center hover:text-ink"
                >
                  {tRoot("TermsOfUse.title")}
                </Link>
                <Link
                  href="/privacy"
                  onClick={() => setMenuOpen(false)}
                  className="inline-flex min-h-11 items-center hover:text-ink"
                >
                  {tRoot("PrivacyPolicy.title")}
                </Link>
                <Link
                  href="/code-signing"
                  onClick={() => setMenuOpen(false)}
                  className="inline-flex min-h-11 items-center hover:text-ink"
                >
                  {tRoot("CodeSigningPolicy.title")}
                </Link>
              </nav>

              {session && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setMenuOpen(false);
                    signOut();
                  }}
                  className="w-full gap-2 text-danger"
                >
                  <SignOut size={16} aria-hidden="true" />
                  {t("drawer.signOut")}
                </Button>
              )}
            </div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    </div>
  );
}

const DOCK_ITEM =
  "flex min-h-[52px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-2 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand";

function DockLink({
  href,
  icon: Icon,
  label,
  active,
}: {
  href: string;
  icon: PhosphorIcon;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        DOCK_ITEM,
        active ? "bg-paper-3 text-ink" : "text-ink-2 hover:text-ink",
      )}
    >
      <Icon size={20} weight={active ? "fill" : "regular"} aria-hidden="true" />
      <span className="truncate">{label}</span>
    </Link>
  );
}

function DockButton({
  icon: Icon,
  label,
  active,
  expanded,
  onClick,
}: {
  icon: PhosphorIcon;
  label: string;
  active: boolean;
  expanded: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-expanded={expanded}
      onClick={onClick}
      className={cn(
        DOCK_ITEM,
        "cursor-pointer border-0",
        active
          ? "bg-paper-3 text-ink"
          : "bg-transparent text-ink-2 hover:text-ink",
      )}
    >
      <Icon size={20} weight={active ? "fill" : "regular"} aria-hidden="true" />
      <span className="truncate">{label}</span>
    </button>
  );
}

function SheetHeader({
  title,
  closeLabel,
  onClose,
}: {
  title: string;
  closeLabel: string;
  onClose: () => void;
}) {
  return (
    <>
      <div
        aria-hidden="true"
        className="mx-auto mt-3 h-1.5 w-10 shrink-0 rounded-full bg-ink-4"
      />
      <div className="flex items-center justify-between px-5 pb-3 pt-2">
        <Drawer.Title className="font-display text-2xl font-semibold tracking-[-0.02em]">
          {title}
        </Drawer.Title>
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full border-0 bg-paper-3 text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </>
  );
}

function SheetLink({
  href,
  icon: Icon,
  title,
  description,
  active,
  onNavigate,
}: {
  href: string;
  icon: PhosphorIcon;
  title: string;
  description: string;
  active: boolean;
  onNavigate: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-[20px] p-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
        active ? "bg-paper-3" : "hover:bg-paper-3",
      )}
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-brand-tint text-brand-text">
        <Icon size={20} aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink">{title}</span>
        <span className="block truncate text-xs text-ink-2">{description}</span>
      </span>
    </Link>
  );
}
