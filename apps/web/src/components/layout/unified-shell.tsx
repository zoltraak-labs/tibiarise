"use client";

import { Footer } from "../footer/footer";
import { DesktopSidebar } from "./desktop-sidebar";
import { MobileBottomDock } from "./mobile-bottom-dock";

interface UnifiedShellProps {
  children: React.ReactNode;
  showFooter?: boolean;
}

export function UnifiedShell({
  children,
  showFooter = false,
}: UnifiedShellProps) {
  return (
    <div className="relative min-h-dvh bg-background overflow-x-hidden text-foreground">
      <div className="hidden lg:block">
        <DesktopSidebar />
      </div>

      <MobileBottomDock />

      <div className="flex flex-col min-h-dvh transition-all duration-300 lg:pl-[220px]">
        <main className="flex-1 w-full">{children}</main>
        {showFooter && <Footer />}
      </div>
    </div>
  );
}
