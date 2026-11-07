"use client";

import { useReducedMotion } from "framer-motion";
import { ReactLenis, useLenis } from "lenis/react";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Pauses Lenis while a Radix dialog, sheet or menu locks the page.
 * react-remove-scroll marks the body with data-scroll-locked; without this
 * the wheel would still move the page behind the overlay.
 */
function ScrollLockSync() {
  const lenis = useLenis();

  useEffect(() => {
    if (!lenis) return;
    const body = document.body;
    const sync = () => {
      if (body.hasAttribute("data-scroll-locked")) lenis.stop();
      else lenis.start();
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(body, {
      attributes: true,
      attributeFilter: ["data-scroll-locked"],
    });
    return () => observer.disconnect();
  }, [lenis]);

  return null;
}

/** New route, new page: start at the top without easing through the old one. */
function RouteReset() {
  const lenis = useLenis();
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname) return;
    lenis?.scrollTo(0, { immediate: true, force: true });
  }, [pathname, lenis]);

  return null;
}

/**
 * Smooth wheel scrolling for the whole page (Lenis). Touch keeps the native
 * feel, nested scroll areas (tables, dialogs, menus) scroll on their own, and
 * prefers-reduced-motion turns the smoothing off.
 */
export function SmoothScroll({ children }: { children: React.ReactNode }) {
  const reduceMotion = useReducedMotion();
  return (
    <ReactLenis
      root
      options={{
        lerp: 0.11,
        // Reduced motion: native wheel scrolling, no easing.
        smoothWheel: !reduceMotion,
        allowNestedScroll: true,
        anchors: { offset: -88 },
      }}
    >
      <ScrollLockSync />
      <RouteReset />
      {children}
    </ReactLenis>
  );
}
