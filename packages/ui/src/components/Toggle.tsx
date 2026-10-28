"use client";

import * as React from "react";
import { cn } from "../utils/cn";
import { Switch } from "./Switch";

export interface ToggleProps {
  label: React.ReactNode;
  /** Optional line under the label explaining the effect. */
  description?: React.ReactNode;
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  name?: string;
  className?: string;
}

/**
 * Settings row with a label (and optional description) on the left and a
 * pill switch on the right (spec §2.5). The whole row is a 44px+ target:
 * clicking the label toggles the switch.
 */
export function Toggle({
  label,
  description,
  checked,
  defaultChecked,
  onCheckedChange,
  disabled,
  id,
  name,
  className,
}: ToggleProps) {
  const autoId = React.useId();
  const switchId = id ?? `toggle-${autoId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const descriptionId = description ? `${switchId}-description` : undefined;

  return (
    <div
      className={cn(
        "flex min-h-11 items-center justify-between gap-4 py-1.5",
        disabled && "opacity-60",
        className,
      )}
    >
      <label
        htmlFor={switchId}
        className={cn(
          "flex min-w-0 flex-1 flex-col gap-0.5",
          disabled ? "cursor-not-allowed" : "cursor-pointer",
        )}
      >
        <span className="text-sm font-medium text-ink">{label}</span>
        {description && (
          <span id={descriptionId} className="text-[13px] text-ink-2">
            {description}
          </span>
        )}
      </label>
      <Switch
        id={switchId}
        name={name}
        checked={checked}
        defaultChecked={defaultChecked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        aria-describedby={descriptionId}
      />
    </div>
  );
}
