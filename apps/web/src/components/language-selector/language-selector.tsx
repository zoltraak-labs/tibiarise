"use client";
import { GlobeIcon } from "@phosphor-icons/react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
} from "@tibiarise/ui";
import { setCookie } from "cookies-next/client";
import { BR, ES, PL, US } from "country-flag-icons/react/3x2";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/routing";

export const LanguageSelector = () => {
  const locale = useLocale();
  const t = useTranslations("MobileNav.drawer");
  const router = useRouter();
  const pathname = usePathname();
  const onClick = (value: string) => {
    setCookie("NEXT_LOCALE", value);
    router.replace(pathname, { locale: value });
  };
  return (
    <Select onValueChange={onClick} defaultValue={locale}>
      <SelectTrigger
        aria-label={t("language")}
        className="h-11 w-11 justify-center rounded-full border-0 bg-transparent p-0 text-ink-3 shadow-none hover:bg-paper-3 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] [&>svg:last-child]:hidden"
      >
        <GlobeIcon size={18} aria-hidden="true" />
      </SelectTrigger>
      <SelectContent className="min-w-0">
        <SelectGroup>
          <SelectLabel className="px-2">{t("language")}</SelectLabel>
          <SelectItem value="en">
            <span lang="en" className="flex items-center gap-2">
              <US aria-hidden="true" className="h-4" />
              English
            </span>
          </SelectItem>
          <SelectItem value="pt">
            <span lang="pt" className="flex items-center gap-2">
              <BR aria-hidden="true" className="h-4" />
              Português
            </span>
          </SelectItem>
          <SelectItem value="es">
            <span lang="es" className="flex items-center gap-2">
              <ES aria-hidden="true" className="h-4" />
              Español
            </span>
          </SelectItem>
          <SelectItem value="pl">
            <span lang="pl" className="flex items-center gap-2">
              <PL aria-hidden="true" className="h-4" />
              Polski
            </span>
          </SelectItem>
        </SelectGroup>
      </SelectContent>
    </Select>
  );
};
