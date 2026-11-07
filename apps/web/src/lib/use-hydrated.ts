"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False during server render and the hydration pass, true afterwards. Gate
 * anything derived from the current time or the viewer's time zone behind it:
 * cached HTML (ISR) was rendered at another moment and in the server's zone,
 * so rendering it directly on both sides produces a text mismatch (React #418).
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
