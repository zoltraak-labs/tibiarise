"use client";

import { usePathname } from "next/navigation";
import type React from "react";
import { PwaProvider } from "@/components/pwa/pwa-provider";

/**
 * Paths rendered as bare canvases (OBS browser source). They get no PWA
 * install banner, update notice or service worker wiring.
 */
const CHROMELESS = /^\/(?:[a-z]{2}\/)?overlay(?:\/|$)/;

export function isChromelessPath(pathname: string | null): boolean {
  return pathname ? CHROMELESS.test(pathname) : false;
}

/** Mounts the PWA provider everywhere except chromeless routes. */
export function PwaGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (isChromelessPath(pathname)) return <>{children}</>;
  return <PwaProvider>{children}</PwaProvider>;
}
