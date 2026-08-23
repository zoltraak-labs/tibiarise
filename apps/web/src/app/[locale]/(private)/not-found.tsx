import { CompassIcon, HouseIcon } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@tibiarise/ui";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";

export default async function PrivateNotFound() {
  const t = await getTranslations("ErrorStates.notFound");

  return (
    <div className="flex flex-col items-center justify-center min-h-dvh px-8 py-6 text-center gap-5">
      <div className="w-14 h-14 rounded-full bg-paper-3 border border-border flex items-center justify-center">
        <CompassIcon className="w-7 h-7 text-ink-3" />
      </div>
      <div className="space-y-1.5 max-w-sm">
        <h1 className="text-[22px] font-medium tracking-[-0.02em] text-ink">
          {t("title")}
        </h1>
        <p className="font-mono text-[12px] text-ink-3">{t("description")}</p>
      </div>
      <Link href="/dashboard">
        <Button className="h-9 px-4 text-[13px] gap-2">
          <HouseIcon className="h-3.5 w-3.5" />
          {t("goToDashboard")}
        </Button>
      </Link>
    </div>
  );
}
