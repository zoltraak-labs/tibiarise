"use client";

import { DesktopSidebar } from "./desktop-sidebar";
import { MobileBottomDock } from "./mobile-bottom-dock";

interface UnifiedShellProps {
  children: React.ReactNode;
}

export function UnifiedShell({ children }: UnifiedShellProps) {
  return (
    <div className="relative min-h-dvh bg-background overflow-x-hidden text-foreground">
      {/* 🖥️ DESKTOP NAVIGATION SIDEBAR */}
      <div className="hidden lg:block">
        <DesktopSidebar />
      </div>

      {/* 📱 MOBILE NAVIGATION BOTTOM DOCK */}
      <MobileBottomDock />

      {/* 📦 CONTENT HOST AREA */}
      <div className="flex flex-col min-h-dvh lg:pl-56 transition-all duration-300">
        <main className="flex-1 w-full">
          {children}
        </main>
      </div>
    </div>
  );
}
