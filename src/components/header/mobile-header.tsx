"use client";
import { MenuIcon, XCircleIcon, SunIcon, MoonIcon } from "lucide-react";
import { Drawer, DrawerContent, DrawerTrigger } from "../ui/drawer";
import Link from "next/link";
import { useState } from "react";
import { getCookie } from "cookies-next/client";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { LanguageSelector } from "../language-selector/language-selector";
import { DiscordLogo } from "@phosphor-icons/react";
import Image from "next/image";
import { Button } from "../ui/button";

export const MobileHeader = () => {
  const locale = getCookie("NEXT_LOCALE") || "en";
  const t = useTranslations("Header");
  const [isOpen, setIsOpen] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Drawer direction="left" open={isOpen}>
      <div className="flex items-center bg-tprimary/90 border-b-2 border-gold/50 p-4 justify-between">
        <DrawerTrigger onClick={() => setIsOpen(true)}>
          <MenuIcon className="text-white" />
        </DrawerTrigger>
        <Link href="/" className="block text-white">
          <Image src="/logo.svg" width={200} height={120} alt="Tibia Rise" />
        </Link>
        <div>
          <LanguageSelector />
        </div>
      </div>
      <DrawerContent className="h-full rounded-none flex items-center text-center px-4 py-20">
        <XCircleIcon
          size={32}
          className="self-end"
          onClick={() => setIsOpen(false)}
        />

        <div className="flex justify-center items-center w-full my-8">
          <Link href="/" className="block  text-black">
            <Image
              src="/logo-dark.svg"
              width={200}
              height={120}
              alt="Tibia Rise"
            />
          </Link>
        </div>
        <div className="flex flex-col items-center my-4 gap-4 w-full">
          <ul className="flex flex-col my-4 md:my-0 gap-4 md:gap-8 text-black">
            <li>
              <Link href={`/${locale}`} onClick={() => setIsOpen(false)}>
                {t("nav.search")}
              </Link>
            </li>
            <li>
              <Link href={`/${locale}/world`} onClick={() => setIsOpen(false)}>
                {t("nav.experienceByWorld")}
              </Link>
            </li>
            <li>
              <Link href={`/${locale}/tools`} onClick={() => setIsOpen(false)}>
                {t("nav.tools")}
              </Link>
            </li>
            <li>
              <Link
                href={`/${locale}/support`}
                onClick={() => setIsOpen(false)}
              >
                {t("nav.contribute")}
              </Link>
            </li>
          </ul>
          <Button
            variant="ghost"
            size="icon"
            className="mt-4"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            aria-label={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            <span className="relative inline-flex items-center justify-center w-5 h-5">
              <SunIcon className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
              <MoonIcon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
            </span>
          </Button>
          <span className="block mt-10">
            <Link
              className="text-black hover:text-blue-600"
              href="https://discord.gg/BAZDE29Eyf"
            >
              <DiscordLogo size={32} />
            </Link>
          </span>
        </div>
      </DrawerContent>
    </Drawer>
  );
};
