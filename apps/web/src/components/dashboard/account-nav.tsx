"use client";

import { ActiveIndicator } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/routing";
import { cn } from "@/lib/utils";

const ITEMS = [
  {
    href: "/dashboard",
    key: "overview",
    match: (path: string) =>
      path === "/dashboard" || path.startsWith("/dashboard/characters"),
  },
  {
    href: "/dashboard/pet",
    key: "pet",
    match: (path: string) => path.startsWith("/dashboard/pet"),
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
    href: "/dashboard/following",
    key: "following",
    match: (path: string) => path.startsWith("/dashboard/following"),
  },
  {
    href: "/dashboard/companion",
    key: "companion",
    match: (path: string) => path.startsWith("/dashboard/companion"),
  },
  {
    href: "/dashboard/settings",
    key: "settings",
    match: (path: string) => path.startsWith("/dashboard/settings"),
  },
] as const;

type Crumb = { label: string; href?: string };

/**
 * Breadcrumb plus the pill navigation of the account area ("Minha conta").
 * It lives in the account layout so every account page gets exactly one trail.
 */
export function AccountNav({ showPet = false }: { showPet?: boolean }) {
  const t = useTranslations("Dashboard.Account");
  const pathname = usePathname();
  const items = ITEMS.filter((item) => showPet || item.key !== "pet");
  const active = items.find((item) => item.match(pathname));

  const crumbs: Crumb[] = [{ label: t("home"), href: "/" }];
  if (!active || active.key === "overview") {
    crumbs.push(
      pathname.startsWith("/dashboard/characters")
        ? { label: t("title"), href: "/dashboard" }
        : { label: t("title") },
    );
    if (pathname.startsWith("/dashboard/characters")) {
      crumbs.push({ label: t("characters") });
    }
  } else {
    crumbs.push({ label: t("title"), href: "/dashboard" });
    const isNested = pathname !== active.href;
    crumbs.push(
      isNested
        ? { label: t(active.key), href: active.href }
        : { label: t(active.key) },
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-3 px-4 pb-4 sm:px-8">
      <nav aria-label={t("breadcrumb")} className="px-1">
        <ol className="flex flex-wrap items-center gap-1.5 text-[13px] text-ink-3">
          {crumbs.map((crumb, index) => (
            <li key={crumb.label} className="flex items-center gap-1.5">
              {index > 0 && <span aria-hidden="true">›</span>}
              {crumb.href ? (
                <Link
                  href={crumb.href}
                  className="rounded-full transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  {crumb.label}
                </Link>
              ) : (
                <span aria-current="page" className="text-ink-2">
                  {crumb.label}
                </span>
              )}
            </li>
          ))}
        </ol>
      </nav>

      {/* The scroller is the positioned parent, so the indicator measures
          each link against it and scrolls with the pills. */}
      <nav
        aria-label={t("label")}
        className="relative -mx-1 overflow-x-auto px-1 py-1"
      >
        <ActiveIndicator className="bg-paper-3" />
        <ul className="flex w-max gap-0.5 rounded-full bg-paper-2 p-1 shadow-[var(--shadow)]">
          {items.map((item) => {
            const current = item === active;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "relative inline-flex h-11 items-center whitespace-nowrap rounded-full px-3.5 text-[14px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:h-9",
                    current ? "text-ink" : "text-ink-3 hover:text-ink",
                  )}
                >
                  {t(item.key)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
