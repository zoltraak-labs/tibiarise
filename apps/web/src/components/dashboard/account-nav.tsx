"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/routing";
import { cn } from "@/lib/utils";

const ITEMS = [
  {
    href: "/dashboard",
    key: "overview",
    match: (path: string) => path === "/dashboard",
  },
  {
    href: "/dashboard/profit-manager",
    key: "profit",
    match: (path: string) => path.startsWith("/dashboard/profit-manager"),
  },
  {
    href: "/dashboard/party",
    key: "parties",
    match: (path: string) => path.startsWith("/dashboard/party"),
  },
  {
    href: "/dashboard/overlay",
    key: "overlay",
    match: (path: string) => path.startsWith("/dashboard/overlay"),
  },
  {
    href: "/dashboard/settings",
    key: "settings",
    match: (path: string) => path.startsWith("/dashboard/settings"),
  },
] as const;

/** Pill navigation for the account area ("Minha conta"). */
export function AccountNav() {
  const t = useTranslations("Dashboard.Account");
  const pathname = usePathname();

  return (
    <nav aria-label={t("label")} className="mb-6 overflow-x-auto">
      <ul className="flex w-max gap-1.5">
        {ITEMS.map((item) => {
          const active = item.match(pathname);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-10 items-center rounded-full px-4 text-[13px] font-medium transition-colors",
                  active ? "bg-paper-3 text-ink" : "text-ink-2 hover:text-ink",
                )}
              >
                {t(item.key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
