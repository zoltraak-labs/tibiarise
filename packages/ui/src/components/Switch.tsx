"use client";

import * as SwitchPrimitive from "@radix-ui/react-switch";
import * as React from "react";
import { cn } from "../utils/cn";

export interface SwitchProps
  extends React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root> {
  label?: string;
}

export const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitive.Root>,
  SwitchProps
>(({ className, label, id, ...props }, ref) => {
  const switchEl = (
    <SwitchPrimitive.Root
      ref={ref}
      id={id}
      className={cn(
        "peer inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-border-strong bg-paper-3 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-sage-light disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-sage data-[state=checked]:border-sage",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          "pointer-events-none block h-4 w-4 rounded-full bg-white shadow-sm ring-0 transition-transform duration-200 data-[state=checked]:translate-x-[16px] data-[state=unchecked]:translate-x-0.5",
        )}
      />
    </SwitchPrimitive.Root>
  );

  if (label) {
    return (
      <div className="flex items-center gap-2 font-sans select-none">
        {switchEl}
        <label
          htmlFor={id}
          className="text-[13px] font-medium text-ink-2 cursor-pointer peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
        >
          {label}
        </label>
      </div>
    );
  }

  return switchEl;
});

Switch.displayName = SwitchPrimitive.Root.displayName;
