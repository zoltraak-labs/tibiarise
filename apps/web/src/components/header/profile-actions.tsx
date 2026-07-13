"use client";

import { Button } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";

export const ProfileActions = () => {
  const t = useTranslations("Header");
  return (
    <Link href="/dashboard/characters">
      <Button>{t("goToDashboard")}</Button>
    </Link>
  );
};
