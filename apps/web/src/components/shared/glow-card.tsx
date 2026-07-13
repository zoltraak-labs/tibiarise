"use client";

import {
  type HTMLMotionProps,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from "framer-motion";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface GlowCardProps extends Omit<HTMLMotionProps<"div">, "children"> {
  children?: React.ReactNode;
  glowColor?: string;
  enableTilt?: boolean;
}

export function GlowCard({
  children,
  className,
  glowColor = "color-mix(in oklch, var(--primary) 15%, transparent)",
  enableTilt = true,
  ...props
}: GlowCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [isMobile, setIsMobile] = useState(true);

  // Check if device is touch-based
  useEffect(() => {
    const checkDevice = () => {
      setIsMobile(
        window.matchMedia("(max-width: 768px)").matches ||
          "ontouchstart" in window ||
          navigator.maxTouchPoints > 0,
      );
    };
    checkDevice();
    window.addEventListener("resize", checkDevice);
    return () => window.removeEventListener("resize", checkDevice);
  }, []);

  // Motion values for tracking cursor positions
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  // Smooth out spring controls
  const springConfig = { damping: 25, stiffness: 250, mass: 0.5 };
  const rotateXSpring = useSpring(useMotionValue(0), springConfig);
  const rotateYSpring = useSpring(useMotionValue(0), springConfig);

  // Mouse coordinate mappings
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current || isMobile || !enableTilt) return;

    const rect = cardRef.current.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;

    // Relative mouse positions from center (ranging from -0.5 to 0.5)
    const relativeX = (e.clientX - rect.left) / width - 0.5;
    const relativeY = (e.clientY - rect.top) / height - 0.5;

    // Set absolute mouse coordinates for the glare/glow background positioning
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);

    // Apply rotation ranges (-10deg to 10deg)
    rotateXSpring.set(-relativeY * 10);
    rotateYSpring.set(relativeX * 10);
  };

  const handleMouseEnter = () => {
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    rotateXSpring.set(0);
    rotateYSpring.set(0);
  };

  const borderBg = useTransform(
    [mouseX, mouseY],
    ([x, y]) =>
      `radial-gradient(150px circle at ${x}px ${y}px, color-mix(in oklch, var(--primary) 40%, transparent) 0%, color-mix(in oklch, var(--primary) 20%, transparent) 50%, transparent 100%)`,
  );

  return (
    <motion.div
      ref={cardRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onMouseMove={handleMouseMove}
      style={{
        rotateX: isMobile ? 0 : rotateXSpring,
        rotateY: isMobile ? 0 : rotateYSpring,
        transformStyle: "preserve-3d",
      }}
      className={cn(
        "relative rounded-xl border border-border/80 bg-card text-card-foreground",
        "transition-all duration-300",
        "hover:hover:border-primary/30",
        "overflow-hidden",
        className,
      )}
      {...props}
    >
      {/* Dynamic Border Gradient (Desktop only) */}
      {!isMobile && isHovered && (
        <motion.div
          className="absolute inset-0 pointer-events-none rounded-xl z-20 border border-transparent"
          style={{
            background: borderBg,
            WebkitMask:
              "linear-gradient(#fff, #fff) content-box, linear-gradient(#fff, #fff)",
            WebkitMaskComposite: "xor",
            maskComposite: "exclude",
          }}
        />
      )}

      {/* Content wrapper with a sutil transform translate for 3D depth */}
      <div
        style={{ transform: isMobile ? "none" : "translateZ(10px)" }}
        className="relative z-10 h-full w-full"
      >
        {children}
      </div>
    </motion.div>
  );
}
