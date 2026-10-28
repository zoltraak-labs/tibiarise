"use client";

import { animate, useReducedMotion } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

const EASE = [0.16, 1, 0.3, 1] as const;
// Content painted by the server during the first load is already on screen
// before hydration; counting it from zero then would flash the number.
const INITIAL_LOAD_MS = 2000;
const CHANGE_DURATION = 0.45;

/**
 * Counts a number up from zero the first time it scrolls into view. Later
 * changes (a new input, a toggle) glide from the previous value instead of
 * restarting. Screen readers and reduced motion get the final value.
 */
export function CountUp({
  value,
  format,
  duration = 1.1,
  className,
}: {
  value: number;
  format: (value: number) => string;
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const [shown, setShown] = useState<number | null>(null);
  const [armed, setArmed] = useState(false);
  // Value currently on screen, so a change can start from it.
  const lastRef = useRef(value);
  const introDoneRef = useRef(false);

  // First mount only: decide before paint whether to count in from zero.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once on mount by design
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || reduce || !Number.isFinite(value) || value === 0) {
      introDoneRef.current = true;
      return;
    }
    const visible = el.getBoundingClientRect().top < window.innerHeight;
    if (visible && performance.now() < INITIAL_LOAD_MS) {
      introDoneRef.current = true;
      return;
    }
    setShown(0);
    setArmed(true);
  }, []);

  // The intro: count from zero once the number enters the viewport.
  useEffect(() => {
    const el = ref.current;
    if (!el || !armed) return;
    let controls: ReturnType<typeof animate> | undefined;
    const target = lastRef.current;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        io.disconnect();
        controls = animate(0, target, {
          duration,
          ease: EASE,
          onUpdate: (latest) => setShown(latest),
          onComplete: () => {
            introDoneRef.current = true;
            setShown(null);
            setArmed(false);
          },
        });
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      controls?.stop();
    };
  }, [armed, duration]);

  // Later changes glide from the value on screen to the new one.
  useEffect(() => {
    const from = lastRef.current;
    lastRef.current = value;
    if (!introDoneRef.current || reduce || from === value) return;
    if (!Number.isFinite(from) || !Number.isFinite(value)) return;
    const controls = animate(from, value, {
      duration: CHANGE_DURATION,
      ease: EASE,
      onUpdate: (latest) => setShown(latest),
      onComplete: () => setShown(null),
    });
    return () => controls.stop();
  }, [value, reduce]);

  const final = format(value);

  return (
    <span ref={ref} className={className}>
      <span className="sr-only">{final}</span>
      <span aria-hidden="true">
        {shown === null ? final : format(Math.round(shown))}
      </span>
    </span>
  );
}
