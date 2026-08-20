"use client";

import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { useRouter } from "@/i18n/routing";

/**
 * Look up another character.
 *
 * Shared by the profile header and the not-found page so the recovery path from
 * a failed lookup is the same control that caused it, and so the label exists in
 * exactly one place. It previously sat in the header as a bare input whose only
 * accessible name came from its placeholder.
 */
export function CharacterSearchForm({ className }: { className?: string }) {
  const t = useTranslations("CharacterPage.searchAnother");
  const router = useRouter();
  const inputId = useId();
  const [value, setValue] = useState("");

  const trimmed = value.trim();
  const canSubmit = trimmed.length >= 2;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    router.push(`/character/${encodeURIComponent(trimmed)}`);
  };

  return (
    <form onSubmit={handleSubmit} className={className}>
      <label
        htmlFor={inputId}
        className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.1em] text-ink-3"
      >
        {t("label")}
      </label>
      <div className="flex overflow-hidden rounded-sm border border-border-strong bg-paper-2 transition-colors focus-within:border-sage">
        <input
          id={inputId}
          type="search"
          name="character"
          // Tibia names are multi-word and case-insensitive; browser
          // autocorrect fights them.
          autoCapitalize="words"
          autoCorrect="off"
          spellCheck={false}
          placeholder={t("placeholder")}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          className="h-11 min-w-0 flex-1 border-none bg-transparent px-3 text-[13px] text-ink outline-none placeholder:text-ink-3"
        />
        <button
          type="submit"
          disabled={!canSubmit}
          className="flex min-w-11 items-center justify-center bg-ink px-3 text-paper transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          <MagnifyingGlassIcon size={14} weight="bold" aria-hidden="true" />
          <span className="sr-only">{t("submit")}</span>
        </button>
      </div>
    </form>
  );
}
