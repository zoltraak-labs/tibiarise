"use client";

import { MoonIcon as Moon, SunIcon as Sun } from "@phosphor-icons/react";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";

export function SwitchTheme() {
  const { setTheme } = useTheme();
  const t = useTranslations("MobileNav.drawer");

  return (
    <div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("theme")}
            className="w-11 h-11 sm:w-9 sm:h-9 p-0 text-foreground/60 hover:text-foreground hover:bg-transparent"
          >
            <Sun className="h-[13px] w-[13px] scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90" />
            <Moon className="absolute h-[13px] w-[13px] scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0" />
            <span className="sr-only">{t("theme")}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setTheme("light")}>
            {t("light")}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setTheme("dark")}>
            {t("dark")}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setTheme("system")}>
            {t("system")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
