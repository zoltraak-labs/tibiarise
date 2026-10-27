"use client";

import { Dialog, DialogContent, DialogTitle, Input } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { type KeyboardEvent, useState } from "react";
import { useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface PaletteItem {
  href: string;
  label: string;
}

/**
 * ⌘K palette: jump to a page, or type a character name and press Enter to
 * open its page. Keeps no state beyond the query; closing resets it.
 */
export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const t = useTranslations("TopNav");
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const trimmed = query.trim();

  const pages: PaletteItem[] = [
    { href: "/", label: t("nav.explore") },
    { href: "/world", label: t("nav.rankings") },
    { href: "/tools", label: t("nav.arsenal") },
    { href: "/dashboard", label: t("nav.account") },
  ].filter((item) => item.label.toLowerCase().includes(trimmed.toLowerCase()));

  const items: PaletteItem[] = trimmed
    ? [
        {
          href: `/character/${encodeURIComponent(trimmed)}`,
          label: t("palette.openCharacter", { name: trimmed }),
        },
        ...pages,
      ]
    : pages;

  const go = (item: PaletteItem | undefined) => {
    if (!item) return;
    onOpenChange(false);
    setQuery("");
    router.push(item.href);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => Math.min(index + 1, items.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      go(items[active]);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setQuery("");
        setActive(0);
        onOpenChange(next);
      }}
    >
      <DialogContent className="top-[20%] translate-y-0 p-0 gap-0 overflow-hidden rounded-[24px] border-0 bg-card">
        <DialogTitle className="sr-only">{t("palette.title")}</DialogTitle>
        <div className="p-3">
          <Input
            autoFocus
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder={t("palette.placeholder")}
            aria-label={t("palette.placeholder")}
            className="h-11 rounded-full border-0 bg-paper-3 px-5"
          />
        </div>
        <ul className="max-h-72 overflow-y-auto px-2 pb-2">
          {items.map((item, index) => (
            <li key={item.href}>
              <button
                type="button"
                onMouseEnter={() => setActive(index)}
                onClick={() => go(item)}
                className={cn(
                  "w-full min-h-11 rounded-full px-4 text-left text-sm text-ink transition-colors",
                  index === active ? "bg-paper-3" : "hover:bg-paper-3",
                )}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
        <p className="px-5 pb-4 font-mono text-[11px] text-ink-3">
          {t("palette.hint")}
        </p>
      </DialogContent>
    </Dialog>
  );
}
