"use client";

import * as React from "react";
import { cn } from "../utils/cn";

const ACTIVE_SELECTOR =
  '[aria-current="page"],[aria-current="true"],[aria-pressed="true"],[aria-selected="true"],[data-active="true"]';

/**
 * A pill that slides behind the active item of a pill group (nav, tabs,
 * segmented control). Drop it as the first child of a `relative` container
 * whose items mark the active one with aria-current, aria-pressed,
 * aria-selected or data-active, and give the active item a transparent
 * background so the pill shows through. Moves with transform, so it follows
 * reduced-motion through the global transition rule.
 */
export function ActiveIndicator({ className }: { className?: string }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const [box, setBox] = React.useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);
  const [ready, setReady] = React.useState(false);

  React.useLayoutEffect(() => {
    const parent = ref.current?.parentElement;
    if (!parent) return;

    const measure = () => {
      const active = parent.querySelector<HTMLElement>(ACTIVE_SELECTOR);
      if (!active) {
        setBox(null);
        return;
      }
      setBox({
        x: active.offsetLeft,
        y: active.offsetTop,
        w: active.offsetWidth,
        h: active.offsetHeight,
      });
    };

    measure();
    // Skip the slide on first paint; animate only later changes.
    const frame = requestAnimationFrame(() => setReady(true));
    const mo = new MutationObserver(measure);
    mo.observe(parent, {
      subtree: true,
      attributes: true,
      attributeFilter: [
        "aria-current",
        "aria-pressed",
        "aria-selected",
        "data-active",
      ],
    });
    const ro = new ResizeObserver(measure);
    ro.observe(parent);
    return () => {
      cancelAnimationFrame(frame);
      mo.disconnect();
      ro.disconnect();
    };
  }, []);

  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute top-0 left-0 rounded-full",
        ready &&
          "transition-[transform,width,height,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
        className,
      )}
      style={{
        width: box?.w ?? 0,
        height: box?.h ?? 0,
        transform: `translate(${box?.x ?? 0}px, ${box?.y ?? 0}px)`,
        opacity: box ? 1 : 0,
      }}
    />
  );
}
