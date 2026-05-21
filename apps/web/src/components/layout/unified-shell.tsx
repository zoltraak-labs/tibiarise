"use client";

import { DesktopSidebar } from "./desktop-sidebar";
import { MobileBottomDock } from "./mobile-bottom-dock";

interface UnifiedShellProps {
  children: React.ReactNode;
}

export function UnifiedShell({ children }: UnifiedShellProps) {
  return (
    <div className="relative min-h-screen bg-background overflow-x-hidden text-foreground">
      {/* 🔮 PREMIUM AMBIENT BACKDROP GLOW ORBS */}
      <div className="fixed top-[-10%] left-[-15%] w-[45rem] h-[45rem] bg-primary/5 rounded-full blur-[150px] pointer-events-none -z-10 animate-pulse duration-[8000ms]" />
      <div className="fixed bottom-[-10%] right-[-15%] w-[40rem] h-[40rem] bg-secondary/5 rounded-full blur-[130px] pointer-events-none -z-10 animate-pulse duration-[6000ms]" />

      {/* 🖥️ DESKTOP NAVIGATION SIDEBAR */}
      <div className="hidden lg:block">
        <DesktopSidebar />
      </div>

      {/* 📱 MOBILE NAVIGATION BOTTOM DOCK */}
      <MobileBottomDock />

      {/* 📦 CONTENT HOST AREA */}
      <div className="flex flex-col min-h-screen lg:pl-64 transition-all duration-300">
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-8 py-6 pb-24 lg:pb-12 relative z-10">
          {children}
        </main>
      </div>
    </div>
  );
}
