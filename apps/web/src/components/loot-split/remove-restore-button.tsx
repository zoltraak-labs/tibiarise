"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

interface RemoveRestoreButtonProps {
  removed: boolean;
  onClick: () => void;
  className?: string;
  /** Player name, used to build a specific accessible name (e.g. "Remove Gandalf from split"). */
  playerName?: string;
}

export function RemoveRestoreButton({
  removed,
  onClick,
  className,
  playerName,
}: RemoveRestoreButtonProps) {
  const t = useTranslations("LootSplitPage.form.result.breakdown");
  const label = removed
    ? t("restore", { player: playerName || "" })
    : t("remove", { player: playerName || "" });

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "h-11 w-11 rounded-full flex items-center justify-center border transition-colors cursor-pointer",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage-mid focus-visible:ring-offset-1",
        removed
          ? "bg-sage-light border-sage-mid/40 text-sage hover:bg-sage-mid/20"
          : "bg-paper-3 border-border text-ink-4 hover:text-terra hover:bg-terra-light hover:border-terra-light",
        className,
      )}
    >
      {removed ? (
        // Restore icon (↺)
        <svg
          width="12"
          height="12"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99"
          />
        </svg>
      ) : (
        // Cross icon (×)
        <svg
          width="10"
          height="10"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          viewBox="0 0 12 12"
          aria-hidden="true"
        >
          <path strokeLinecap="round" d="M1.5 1.5l9 9m-9 0l9-9" />
        </svg>
      )}
    </button>
  );
}
