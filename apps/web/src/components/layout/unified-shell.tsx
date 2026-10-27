"use client";

import { MobileBottomDock } from "./mobile-bottom-dock";
import { TopNav } from "./top-nav";

interface UnifiedShellProps {
  children: React.ReactNode;
}

export function UnifiedShell({ children }: UnifiedShellProps) {
  return (
    <div className="relative min-h-dvh bg-background text-foreground">
      <TopNav />

      <MobileBottomDock />

      <div className="flex flex-col min-h-dvh">
        <main className="flex-1 w-full">{children}</main>
      </div>
    </div>
  );
}
