"use client";

import type * as React from "react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

/**
 * Toasts as surface cards. Colors go through Sonner's own CSS variables so
 * they follow the site theme (its built-in light/dark styles would win over
 * utility classes).
 */
export const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      position="top-center"
      // Just below the top nav, away from the phone tab bar at the bottom.
      offset={{ top: 84 }}
      // One at a time: newer toasts replace the front one instead of piling up.
      visibleToasts={1}
      mobileOffset={{ top: 72, left: 16, right: 16 }}
      style={
        {
          "--normal-bg": "var(--paper-2)",
          "--normal-text": "var(--ink)",
          "--normal-border": "transparent",
          "--success-bg": "var(--paper-2)",
          "--success-text": "var(--ink)",
          "--success-border": "transparent",
          "--error-bg": "var(--paper-2)",
          "--error-text": "var(--ink)",
          "--error-border": "transparent",
          "--info-bg": "var(--paper-2)",
          "--info-text": "var(--ink)",
          "--info-border": "transparent",
          "--border-radius": "20px",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast:
            "font-sans !text-[14px] !px-4 !py-3.5 !gap-3 !shadow-[var(--shadow-lg)]",
          description: "!text-ink-2",
          icon: "[&_svg]:!size-5",
          success: "[&_[data-icon]]:!text-brand-text",
          info: "[&_[data-icon]]:!text-brand-text",
          error: "[&_[data-icon]]:!text-danger",
          warning: "[&_[data-icon]]:!text-gold-text",
          actionButton:
            "!h-9 !rounded-full !bg-brand !px-4 !font-semibold !text-[#0d0e10]",
          cancelButton: "!h-9 !rounded-full !bg-paper-3 !px-4 !text-ink",
        },
      }}
      {...props}
    />
  );
};
