"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

interface RemoveRestoreButtonProps {
  removed: boolean;
  onClick: () => void;
  className?: string;
  /** Player name, used to build a specific accessible name. */
  playerName: string;
}

export function RemoveRestoreButton({
  removed,
  onClick,
  className,
  playerName,
}: RemoveRestoreButtonProps) {
  const t = useTranslations("LootSplitPage.form.result.breakdown");
  const label = t(removed ? "restore" : "remove", { name: playerName });

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex size-11 cursor-pointer items-center justify-center rounded-full transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]",
        removed
          ? "bg-brand-tint text-brand-text hover:opacity-85"
          : "text-ink-3 hover:bg-paper-4 hover:text-danger",
        className,
      )}
    >
      {removed ? (
        <svg
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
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
        <svg
          width="12"
          height="12"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 12 12"
          aria-hidden="true"
        >
          <path strokeLinecap="round" d="M1.5 1.5l9 9m-9 0l9-9" />
        </svg>
      )}
    </button>
  );
}
