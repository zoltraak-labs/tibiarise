"use client";

import { CheckIcon as Check } from "@phosphor-icons/react/dist/ssr/Check";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import * as React from "react";
import { cn } from "../utils/cn";

export const Checkbox = React.forwardRef<
  React.ElementRef<typeof CheckboxPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>
>(({ className, ...props }, ref) => (
  <CheckboxPrimitive.Root
    ref={ref}
    className={cn(
      "peer w-4 h-4 shrink-0 rounded-[3px] border border-border-strong bg-background transition-all duration-200 outline-none focus:ring-3 focus:ring-sage-light focus:border-sage data-[state=checked]:bg-sage data-[state=checked]:border-sage data-[state=checked]:text-white aria-invalid:border-terra aria-invalid:ring-3 aria-invalid:ring-terra-light/50 disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  >
    <CheckboxPrimitive.Indicator className="flex items-center justify-center text-current">
      <Check className="h-3 w-3 stroke-[3]" />
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
));

Checkbox.displayName = CheckboxPrimitive.Root.displayName;
