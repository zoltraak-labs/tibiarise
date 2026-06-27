"use client";

import * as React from "react";
import { Toaster as Sonner, ToasterProps } from "sonner";

export const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-ink group-[.toaster]:text-paper group-[.toaster]:font-sans group-[.toaster]:text-[13px] group-[.toaster]:px-4 group-[.toaster]:py-3 group-[.toaster]:rounded-md group-[.toaster]:shadow-sm group-[.toaster]:border group-[.toaster]:border-border-default",
          description: "group-[.toast]:text-ink-3",
          actionButton:
            "group-[.toast]:bg-sage group-[.toast]:text-white group-[.toast]:font-medium group-[.toast]:rounded-sm",
          cancelButton:
            "group-[.toast]:bg-paper-2 group-[.toast]:text-ink-2 group-[.toast]:font-medium group-[.toast]:rounded-sm",
        },
      }}
      {...props}
    />
  );
};
