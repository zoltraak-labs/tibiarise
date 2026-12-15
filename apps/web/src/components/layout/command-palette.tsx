"use client";

import { Dialog, DialogContent, DialogTitle, Input } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { type KeyboardEvent, useId, useState } from "react";
import { useRouter } from "@/i18n/routing";
import { track } from "@/lib/analytics";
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
  const listId = useId();

  const trimmed = query.trim();

  const pages: PaletteItem[] = [
    { href: "/", label: t("nav.explore") },
    { href: "/world", label: t("nav.rankings") },
    { href: "/tools", label: t("nav.arsenal") },
    { href: "/retrospectibia", label: t("nav.retrospectibia") },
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
    if (item.href.startsWith("/character/")) {
      track("character_searched", { source: "palette" });
    }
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
      <DialogContent
        hideClose
        className="top-[16%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-lg"
      >
        <DialogTitle className="sr-only">{t("palette.title")}</DialogTitle>
        <div className="p-3">
          <Input
            autoFocus
            role="combobox"
            aria-expanded={items.length > 0}
            aria-controls={listId}
            aria-activedescendant={
              items[active] ? `${listId}-${active}` : undefined
            }
            aria-autocomplete="list"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder={t("palette.placeholder")}
            aria-label={t("palette.placeholder")}
            className="h-12 rounded-full border-0 bg-paper-3 px-5 text-[15px]"
          />
        </div>
        <div
          id={listId}
          role="listbox"
          aria-label={t("palette.pages")}
          className="max-h-72 overflow-y-auto px-2 pb-2"
        >
          {items.map((item, index) => (
            <div
              key={item.href}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              tabIndex={-1}
              onMouseEnter={() => setActive(index)}
              onClick={() => go(item)}
              onKeyDown={(event) => {
                if (event.key === "Enter") go(item);
              }}
              className={cn(
                "flex min-h-11 cursor-pointer items-center rounded-full px-4 text-sm text-ink transition-colors",
                index === active ? "bg-paper-3" : "hover:bg-paper-3",
              )}
            >
              {item.label}
            </div>
          ))}
        </div>
        <p className="px-5 pb-4 font-mono text-[11px] text-ink-2">
          {t("palette.hint")}
        </p>
      </DialogContent>
    </Dialog>
  );
}
