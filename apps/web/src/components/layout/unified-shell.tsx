"use client";

import { usePathname } from "next/navigation";
import { MobileBottomDock } from "./mobile-bottom-dock";
import { RevealOnScroll } from "./reveal-on-scroll";
import { SiteFooter } from "./site-footer";
import { SmoothScroll } from "./smooth-scroll";
import { TopNav } from "./top-nav";

interface UnifiedShellProps {
  children: React.ReactNode;
}

/**
 * App shell (spec §2.1): top bar, page content, the sitemap footer and, on
 * phones, the floating tab bar. The footer's bottom padding keeps it clear of
 * the dock. Also owns the
 * page motion: smooth scroll, section reveals and the route entrance.
 */
export function UnifiedShell({ children }: UnifiedShellProps) {
  const pathname = usePathname();

  return (
    <SmoothScroll>
      <div className="relative flex min-h-dvh flex-col bg-background text-foreground">
        <TopNav />
        <main id="conteudo" className="w-full flex-1">
          {/* Keyed by route so each page plays its entrance once. */}
          <div key={pathname} className="page-in">
            {children}
          </div>
        </main>
        <SiteFooter />
        <MobileBottomDock />
      </div>
      <RevealOnScroll />
    </SmoothScroll>
  );
}
