import Image from "next/image";
import { Button } from "@/components/ui/button";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";

export default async function NotFound() {
  const t = await getTranslations("NotFoundPage");
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4 gap-6">
      <Image
        src="/assets/Gold_Coin.gif"
        width={64}
        height={64}
        alt="Lost gold coin"
      />
      <h1 className="text-4xl font-bold">{t("title")}</h1>
      <p className="text-muted-foreground max-w-md">
        {t("description")}
      </p>
      <Button asChild>
        <Link href="/">{t("backButton")}</Link>
      </Button>
    </div>
  );
}
