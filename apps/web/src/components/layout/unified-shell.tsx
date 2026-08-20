"use client";

import { useTranslations } from "next-intl";
import { Footer } from "../footer/footer";
import { DesktopSidebar } from "./desktop-sidebar";
import { MobileBottomDock } from "./mobile-bottom-dock";

interface UnifiedShellProps {
  children: React.ReactNode;
}

/**
 * The public shell.
 *
 * It previously exposed exactly one landmark — `<main>` — with no `header`, no
 * `footer`, and no way past the ten sidebar stops to reach page content. The
 * `Footer` component below already existed, fully written and translated, and
 * was mounted nowhere: legal links lived inside the sidebar's login card.
 */
export function UnifiedShell({ children }: UnifiedShellProps) {
  const t = useTranslations("General");

  return (
    <div className="relative min-h-dvh bg-background overflow-x-hidden text-foreground">
      {/* Keyboard users reached the search field at tab stop 14, behind the
          whole shell. */}
      <a
        href="#main-content"
        className="sr-only rounded-sm bg-ink px-4 py-2 font-mono text-[12px] text-paper focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage"
      >
        {t("skipToContent")}
      </a>

      <div className="hidden lg:block">
        <DesktopSidebar />
      </div>

      <MobileBottomDock />

      <div className="flex flex-col min-h-dvh transition-all duration-300 lg:pl-[220px]">
        <main id="main-content" className="flex-1 w-full">
          {children}
        </main>
        <Footer />
      </div>
    </div>
  );
}
