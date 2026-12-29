"use client";

import { useTranslations } from "next-intl";
import { PRIMARY } from "@/components/dashboard/personal/shared";
import { useRouter } from "@/i18n/routing";

export function AccountError() {
  const t = useTranslations("Dashboard.Personal.error");
  const retry = useTranslations("Dashboard.Personal.range");
  const router = useRouter();
  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 pb-12 sm:px-8">
      <div
        role="alert"
        className="flex flex-col items-center gap-3 rounded-[28px] bg-paper-2 px-6 py-16 text-center shadow-[var(--shadow)]"
      >
        <h1 className="text-xl font-semibold text-ink">{t("title")}</h1>
        <p className="text-sm text-ink-2">{t("body")}</p>
        <button
          type="button"
          onClick={() => router.refresh()}
          className={`${PRIMARY} mt-2`}
        >
          {retry("retry")}
        </button>
      </div>
    </div>
  );
}
