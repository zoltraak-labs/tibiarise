"use client";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
} from "@/components/ui/select";
import { getCookie, setCookie } from "cookies-next/client";
import { US, BR, ES } from "country-flag-icons/react/3x2";
import { GlobeIcon } from "lucide-react";
import { usePathname, useRouter } from "@/i18n/routing";
import { useLocale } from "next-intl";

export const LanguageSelector = () => {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const onClick = (value: string) => {
    setCookie("NEXT_LOCALE", value);
    router.replace(pathname, { locale: value });
  };
  return (
    <Select onValueChange={onClick} defaultValue={locale}>
      <SelectTrigger>
        <GlobeIcon />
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
