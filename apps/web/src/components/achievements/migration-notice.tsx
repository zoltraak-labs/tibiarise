"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link } from "@/i18n/routing";
import { ACHIEVEMENTS_NOTICE_UNTIL } from "@/lib/achievements-ui";

const STORAGE_KEY = "tr-achievements-v2-notice";

/**
 * Dismissible notice that achievements changed. It shows for 30 days after the
 * release, until the visitor closes it.
 */
export function MigrationNotice({ href }: { href?: string }) {
  const t = useTranslations("AchievementsPage.notice");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (new Date() > new Date(`${ACHIEVEMENTS_NOTICE_UNTIL}T23:59:59Z`)) return;
    try {
      setVisible(window.localStorage.getItem(STORAGE_KEY) !== "closed");
    } catch {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  const close = () => {
    setVisible(false);
    try {
      window.localStorage.setItem(STORAGE_KEY, "closed");
    } catch {
      // The notice just comes back next time.
    }
  };

  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[22px] bg-paper-3 px-5 py-3 text-[13px] text-ink"
    >
      <p className="min-w-0 flex-1">
        {t("text")}{" "}
        {href ? (
          <Link href={href} className="font-medium text-brand-text underline">
            {t("link")}
          </Link>
        ) : null}
      </p>
      <button
        type="button"
        onClick={close}
        className="press min-h-11 rounded-full bg-paper-2 px-4 text-[13px] text-ink"
      >
        {t("close")}
      </button>
    </div>
  );
}
