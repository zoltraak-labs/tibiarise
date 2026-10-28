"use client";

import {
  DesktopIcon as Desktop,
  MoonIcon as Moon,
  SunIcon as Sun,
} from "@phosphor-icons/react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  SegmentedControl,
} from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

type ThemeChoice = "light" | "dark" | "system";

const CHOICES: ThemeChoice[] = ["light", "dark", "system"];
const ICONS = { light: Sun, dark: Moon, system: Desktop } as const;

function isChoice(value: string | undefined): value is ThemeChoice {
  return value === "light" || value === "dark" || value === "system";
}

/**
 * Theme switch (spec §2.1): claro, escuro or sistema.
 * - "menu" (default): 44px round icon button that opens a radio menu; the
 *   icon shows the current choice.
 * - "segmented": inline pill control, used in the mobile menu drawer.
 */
export function SwitchTheme({
  className,
  variant = "menu",
}: {
  className?: string;
  variant?: "menu" | "segmented";
}) {
  const { theme, setTheme } = useTheme();
  const t = useTranslations("TopNav.theme");
  // next-themes only knows the stored choice after mount.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const current: ThemeChoice = mounted && isChoice(theme) ? theme : "system";

  if (variant === "segmented") {
    return (
      <SegmentedControl
        aria-label={t("label")}
        value={current}
        onValueChange={(value) => setTheme(value)}
        options={CHOICES.map((value) => ({ value, label: t(value) }))}
        tone="surface"
        className={className}
      />
    );
  }

  const Icon = ICONS[current];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${t("label")}: ${t(current)}`}
        className={cn(
          "inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-paper-2 text-ink shadow-[var(--shadow)] transition-colors hover:bg-paper-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
          className,
        )}
      >
        <Icon size={16} aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuRadioGroup
          value={current}
          onValueChange={(value) => setTheme(value)}
        >
          {CHOICES.map((value) => {
            const ItemIcon = ICONS[value];
            return (
              <DropdownMenuRadioItem key={value} value={value}>
                <ItemIcon size={14} aria-hidden="true" className="mr-2" />
                {t(value)}
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
