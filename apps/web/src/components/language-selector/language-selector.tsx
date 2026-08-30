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
import { BR, ES, US } from "country-flag-icons/react/3x2";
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
        className="w-11 h-11 sm:w-9 sm:h-9 p-0 border-0 shadow-none bg-transparent text-foreground/60 hover:text-foreground [&>svg:last-child]:hidden"
      >
        <GlobeIcon size={13} />
      </SelectTrigger>
      <SelectContent className="min-w-0">
        <SelectGroup>
          <SelectLabel className="pl-2 pr-2">Language</SelectLabel>
          <SelectItem value="en">
            <US title="United States" className="h-4" />
          </SelectItem>
          <SelectItem value="pt">
            <BR title="Brazil" className="h-4" />
          </SelectItem>
          <SelectItem value="es">
            <ES title="Spain" className="h-4" />
          </SelectItem>
        </SelectGroup>
      </SelectContent>
    </Select>
  );
};
