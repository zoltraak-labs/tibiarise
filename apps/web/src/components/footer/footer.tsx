"use client";

import { Button, Logo } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";

export function Footer() {
  const t = useTranslations("Footer");

  return (
    <footer className="mt-12 border-t border-border bg-paper-2 px-4 pb-28 pt-10 sm:px-6 lg:px-8 lg:pb-10">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-10 pb-10 md:grid-cols-[1.5fr_1fr_1fr]">
          <div className="max-w-md">
            <Link href="/" className="inline-flex items-center">
              <Logo />
            </Link>
            <p className="mt-4 text-sm leading-relaxed text-ink">
              {t("description")}
            </p>
            <div className="mt-5 flex flex-col items-start gap-2 text-sm">
              <Link
                href="mailto:contact@tibiarise.app"
                className="text-ink-2 underline-offset-4 hover:text-sage hover:underline"
              >
                contact@tibiarise.app
              </Link>
              <Link
                href="https://discord.gg/BAZDE29Eyf"
                target="_blank"
                className="text-ink-2 underline-offset-4 hover:text-sage hover:underline"
              >
                {t("discord")}
              </Link>
            </div>
          </div>

          <nav aria-label={t("explore")}>
            <h2 className="mb-4 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-ink-3">
              {t("explore")}
            </h2>
            <ul className="space-y-3 text-sm">
              <li>
                <Link href="/tools" className="text-ink-2 hover:text-sage">
                  {t("tools")}
                </Link>
              </li>
              <li>
                <Link href="/world" className="text-ink-2 hover:text-sage">
                  {t("rankings")}
                </Link>
              </li>
              <li>
                <Link href="/support" className="text-ink-2 hover:text-sage">
                  {t("support")}
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label={t("trust")}>
            <h2 className="mb-4 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-ink-3">
              {t("trust")}
            </h2>
            <ul className="space-y-3 text-sm">
              <li>
                <Link href="/partners" className="text-ink-2 hover:text-sage">
                  {t("partners")}
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="text-ink-2 hover:text-sage">
                  {t("privacy")}
                </Link>
              </li>
              <li>
                <Link href="/terms" className="text-ink-2 hover:text-sage">
                  {t("terms")}
                </Link>
              </li>
              <li>
                <Button
                  type="button"
                  onClick={() => {
                    window.dispatchEvent(
                      new CustomEvent("tibiarise-open-cookie-preferences"),
                    );
                  }}
                  className="inline-flex min-h-11 border-0 bg-transparent p-0 text-left text-sm font-normal text-ink-2 hover:bg-transparent hover:text-sage"
                >
                  {t("cookies")}
                </Button>
              </li>
            </ul>
          </nav>
        </div>

        <div className="border-t border-border pt-6 text-xs leading-relaxed text-ink-3">
          <p>
            {t.rich("tibia", {
              tibia: (chunks) => (
                <Link
                  href="https://tibia.com"
                  target="_blank"
                  className="font-medium text-ink-2 hover:text-sage"
                >
                  {chunks}
                </Link>
              ),
              cip: (chunks) => (
                <Link
                  href="https://www.cipsoft.com/en/"
                  target="_blank"
                  className="font-medium text-ink-2 hover:text-sage"
                >
                  {chunks}
                </Link>
              ),
            })}
          </p>
          <p className="mt-2">
            {t.rich("thanks", {
              data: (chunks) => (
                <Link
                  href="https://tibiadata.com/"
                  target="_blank"
                  className="font-medium text-ink-2 hover:text-sage"
                >
                  {chunks}
                </Link>
              ),
              wiki: (chunks) => (
                <Link
                  href="https://www.tibiawiki.com.br/"
                  target="_blank"
                  className="font-medium text-ink-2 hover:text-sage"
                >
                  {chunks}
                </Link>
              ),
              trade: (chunks) => (
                <Link
                  href="https://tibiatrade.gg/"
                  target="_blank"
                  className="font-medium text-ink-2 hover:text-sage"
                >
                  {chunks}
                </Link>
              ),
            })}
          </p>
          <p className="mt-4">
            {t("madeWith")}{" "}
            <Link
              href="https://github.com/gitlherme"
              target="_blank"
              className="font-medium text-ink-2 hover:text-sage"
            >
              gitlherme
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
