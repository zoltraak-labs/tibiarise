"use client";

import { useReducedMotion } from "framer-motion";

/**
 * A short loop of the real Tibia client behind the overlay previews, so
 * streamers see the blocks over the game as OBS will show them. With
 * reduced motion only the first frame shows.
 */
export function GameScene() {
  const reduce = useReducedMotion();
  return (
    <div aria-hidden="true" className="absolute inset-0">
      <video
        className="size-full object-cover"
        src="/stream-scene/tibia.mp4"
        poster="/stream-scene/tibia.jpg"
        autoPlay={!reduce}
        muted
        loop
        playsInline
        preload="metadata"
      />
    </div>
  );
}
