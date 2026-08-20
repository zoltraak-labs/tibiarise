"use client";

import { Button } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";

export const Footer = () => {
  const t = useTranslations("Footer");
  return (
    <footer className="mt-12 flex flex-col items-center justify-center gap-1 border-t border-border py-8 text-center text-foreground">
      <span className="block">
        {t("madeWith")}{" "}
        <Link
          href="https://github.com/gitlherme"
          target="_blank"
          className="font-bold"
        >
          gitlherme
        </Link>
      </span>

      <span className="block">
        <Link
          className="text-foreground hover:text-primary"
          href="mailto:contact@tibiarise.app"
        >
          contact@tibiarise.app
        </Link>
      </span>

      <span className="block">
        <Link
          className="text-foreground hover:text-primary"
          href="https://discord.gg/BAZDE29Eyf"
        >
          {t("discord")}
        </Link>
      </span>

      <div className="flex gap-4 text-xs font-medium text-ink my-2">
        <Link href="/privacy" className="hover:text-primary transition-colors">
          {t("privacy")}
        </Link>
        <span>•</span>
        <Link href="/terms" className="hover:text-primary transition-colors">
          {t("terms")}
        </Link>
        <span>•</span>
        <Button
          type="button"
          onClick={() => {
            window.dispatchEvent(
              new CustomEvent("tibiarise-open-cookie-preferences"),
            );
          }}
          className="hover:text-primary transition-colors cursor-pointer bg-transparent border-0 p-0 text-xs font-medium text-ink"
        >
          {t("cookies")}
        </Button>
      </div>

      <span className="text-xs">
        {t.rich("tibia", {
          tibia: (chunks) => (
            <Link
              href="https://tibia.com"
              target="_blank"
              className="font-bold"
            >
              {chunks}
            </Link>
          ),
          cip: (chunks) => (
            <Link
              href="https://www.cipsoft.com/en/"
              target="_blank"
              className="font-bold"
            >
              {chunks}
            </Link>
          ),
        })}
      </span>

      <span className="text-xs">
        {t.rich("thanks", {
          data: (chunks) => (
            <Link
              href="https://tibiadata.com/"
              target="_blank"
              className="font-bold"
            >
              {chunks}
            </Link>
          ),
          wiki: (chunks) => (
            <Link
              href="https://www.tibiawiki.com.br/"
              target="_blank"
              className="font-bold"
            >
              {chunks}
            </Link>
          ),
          trade: (chunks) => (
            <Link
              href="https://tibiatrade.gg/"
              target="_blank"
              className="font-bold"
            >
              {chunks}
            </Link>
          ),
        })}
      </span>
    </footer>
  );
};
