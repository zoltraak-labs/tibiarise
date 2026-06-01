"use client";

import { useTranslations } from "next-intl";

import { Ribbon } from "../ribbon/ribbon";
import { LanguageSelector } from "../language-selector/language-selector";
import Image from "next/image";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { signInGoogleAction } from "@/app/actions/auth.action";
import { useSession } from "next-auth/react";
import { ProfileActions } from "./profile-actions";
import { Link } from "@/i18n/routing";
import { useTheme } from "next-themes";
import { SunIcon, MoonIcon } from "lucide-react";

export const Header = () => {
  const { data: session } = useSession();
  const t = useTranslations("Header");
  const tRibbon = useTranslations("Ribbon");
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <>
      <Ribbon>
        {tRibbon.rich("message", {
          highlight: (chunks) => <b>{chunks}</b>,
          compare: (chunks) => (
            <Link href={`/experience-simulator`} className="underline">
              {chunks}
            </Link>
          ),
        })}
      </Ribbon>
      <div className="mb-12 border-b border-gold/30 bg-background/95 backdrop-blur-sm">
        <div className="flex flex-col md:flex-row justify-center md:justify-between container mx-auto py-6 items-center">
          <Link href={``} className="block text-primary">
            <Image
              src="/logo-dark.svg"
              alt="Tibia Rise Logo"
              width={200}
              height={120}
            />
          </Link>

          <div className="flex flex-col md:flex-row items-center md:gap-12">
            <ul className="flex flex-row my-4 md:my-0 gap-4 md:gap-8 text-primary">
              <li>
                <Link
                  href={``}
                  className="hover:text-tprimary hover:font-semibold hover:transition-all hover:ease-in"
                >
                  {t("nav.search")}
                </Link>
              </li>
              <li>
                <Link
                  href={`/world`}
                  className="hover:text-tprimary hover:font-semibold hover:transition-all hover:ease-in"
                >
                  {t("nav.experienceByWorld")}
                </Link>
              </li>
              <li>
                <Link
                  href={`/tools`}
                  className="hover:text-tprimary hover:font-semibold hover:transition-all hover:ease-in flex gap-2"
                >
                  {t("nav.tools")}
                  <Badge className="bg-tprimary">{t("toolsBadge")}</Badge>
                </Link>
              </li>
              <li>
                <Link
                  href={`/support`}
                  className="hover:text-tprimary hover:font-semibold hover:transition-all hover:ease-in"
                >
                  {t("nav.contribute")}
                </Link>
              </li>
            </ul>
          </div>

          <div className="flex gap-4 items-center">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              aria-label={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              <span className="relative inline-flex items-center justify-center w-5 h-5">
                <SunIcon className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
                <MoonIcon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
              </span>
            </Button>
            {session ? (
              <ProfileActions />
            ) : (
              <Button onClick={signInGoogleAction}>{t("login")}</Button>
            )}
            <LanguageSelector />
          </div>
        </div>
      </div>
    </>
  );
};
