"use client";

import React, { useRef, useState, useEffect } from "react";
import { motion, useMotionValue, useSpring, useTransform, HTMLMotionProps } from "framer-motion";
import { cn } from "@/lib/utils";

interface GlowCardProps extends Omit<HTMLMotionProps<"div">, "children"> {
  children?: React.ReactNode;
  glowColor?: string;
  enableTilt?: boolean;
}

export function GlowCard({
  children,
  className,
  glowColor = "rgba(129, 140, 248, 0.15)", // Periwinkle light glow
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
        ("ontouchstart" in window) ||
        (navigator.maxTouchPoints > 0)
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
    if (!cardRef.current || (isMobile && enableTilt)) return;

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

  // Convert mouse values to visual gradient positions
  const glowBg = useTransform(
    [mouseX, mouseY],
    ([x, y]) => `radial-gradient(400px circle at ${x}px ${y}px, ${glowColor}, transparent 80%)`
  );

  const borderBg = useTransform(
    [mouseX, mouseY],
    ([x, y]) => `radial-gradient(150px circle at ${x}px ${y}px, rgba(129, 140, 248, 0.4) 0%, rgba(167, 139, 250, 0.2) 50%, transparent 100%)`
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
        "shadow-soft transition-all duration-300",
        "hover:shadow-2xl hover:border-primary/30",
        "overflow-hidden",
        className
      )}
      {...props}
    >
      {/* Dynamic Glow Spot (Desktop only) */}
      {!isMobile && isHovered && (
        <motion.div
          className="absolute inset-0 pointer-events-none z-0"
          style={{ background: glowBg }}
        />
      )}

      {/* Dynamic Border Gradient (Desktop only) */}
      {!isMobile && isHovered && (
        <motion.div
          className="absolute inset-0 pointer-events-none rounded-xl z-20 border border-transparent"
          style={{
            background: borderBg,
            WebkitMask: "linear-gradient(#fff, #fff) content-box, linear-gradient(#fff, #fff)",
            WebkitMaskComposite: "xor",
            maskComposite: "exclude",
          }}
        />
      )}

      {/* Glare Glass Effect */}
      {!isMobile && isHovered && (
        <div 
          className="absolute inset-0 pointer-events-none z-10 opacity-30 bg-[linear-gradient(105deg,transparent_30%,rgba(255,255,255,0.1)_40%,rgba(255,255,255,0.2)_50%,rgba(255,255,255,0.1)_60%,transparent_70%)] bg-[length:200%_200%]" 
          style={{
            backgroundPosition: `${(mouseX.get() / (cardRef.current?.getBoundingClientRect().width || 1)) * 100}%`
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
