"use client";

import {
  ClipboardIcon,
  HourglassMediumIcon,
  SpinnerGapIcon,
} from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { DISPLAY_FONT } from "@/components/dashboard/account-glyphs";
import {
  PENDING_VERIFICATIONS_KEY,
  type PendingVerification,
  useUpdateVerificationCode,
} from "@/queries/verify-character.queries";

const GRID =
  "grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] gap-4";

/**
 * Characters whose code was generated but whose comment has not been
 * checked yet. Shown next to the verified ones; "Check" runs the same
 * comment verification as the dialog.
 */
export function PendingVerifications({
  items,
  email,
}: {
  items: PendingVerification[];
  email: string;
}) {
  if (items.length === 0) return null;
  return (
    <ul className={GRID} aria-label="pending">
      {items.map((item) => (
        <PendingCard key={item.id} item={item} email={email} />
      ))}
    </ul>
  );
}

function PendingCard({
  item,
  email,
}: {
  item: PendingVerification;
  email: string;
}) {
  const t = useTranslations("Dashboard.VerifyCharacterPage");
  const queryClient = useQueryClient();
  const check = useUpdateVerificationCode();

  const remove = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/verify-character/${item.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("remove failed");
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: PENDING_VERIFICATIONS_KEY }),
    onError: () => toast.error(t("pending.removeFailed")),
  });

  const run = () =>
    check.mutate(item.code, {
      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: ["user", email, "characters"],
        });
        queryClient.invalidateQueries({ queryKey: PENDING_VERIFICATIONS_KEY });
      },
    });

  return (
    <li className="flex flex-col gap-4 rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]">
      <div className="flex items-start justify-between gap-3">
        <div
          className="min-w-0 truncate font-display text-[24px] font-semibold tracking-[-0.015em] text-ink"
          style={DISPLAY_FONT}
        >
          {item.characterName}
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-paper-3 px-2.5 py-1 text-[12px] text-ink-2">
          <HourglassMediumIcon size={12} aria-hidden="true" />
          {t("pending.badge")}
        </span>
      </div>
      <p className="text-[13px] text-ink-2">{t("pending.hint")}</p>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 select-all break-all rounded-[16px] bg-paper-3 px-3 py-2.5 text-center font-mono text-[12px] text-ink">
          {item.code}
        </code>
        <button
          type="button"
          aria-label={t("steps.secondStep.copyLabel")}
          className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-paper-3 text-ink transition-colors hover:bg-paper-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          onClick={() => {
            navigator.clipboard.writeText(item.code);
            toast.info(t("pending.copied"));
          }}
        >
          <ClipboardIcon size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="mt-auto flex flex-col gap-2">
        <button
          type="button"
          onClick={run}
          disabled={check.isPending || remove.isPending}
          className="inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-brand px-5 text-[14px] font-semibold text-[#0d0e10] transition-[filter] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60"
        >
          {check.isPending ? (
            <>
              <SpinnerGapIcon
                className="size-4 animate-spin"
                aria-hidden="true"
              />
              {t("pending.checking")}
            </>
          ) : (
            t("pending.check")
          )}
        </button>
        <button
          type="button"
          onClick={() => remove.mutate()}
          disabled={check.isPending || remove.isPending}
          className="inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-paper-3 px-4 text-[14px] text-ink transition-colors hover:bg-paper-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60"
        >
          {remove.isPending ? t("pending.removing") : t("pending.remove")}
        </button>
      </div>
    </li>
  );
}
