"use client";

import { ActiveIndicator } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Link, usePathname } from "@/i18n/routing";
import { cn } from "@/lib/utils";

const ITEMS = [
  {
    href: "/dashboard",
    key: "overview",
    match: (path: string) =>
      path === "/dashboard" || path === "/dashboard/comparison",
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

/**
 * Whether a horizontal scroller rests at its start or end. Also brings the
 * current page's pill into view, which on a phone may start off screen.
 */
function useScrollEdges(current: string | undefined) {
  const ref = useRef<HTMLElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  // biome-ignore lint/correctness/useExhaustiveDependencies: `current` is the trigger: a new page moves the pill.
  useEffect(() => {
    const scroller = ref.current;
    const pill = scroller?.querySelector<HTMLElement>("[aria-current=page]");
    if (!scroller || !pill) return;
    const box = scroller.getBoundingClientRect();
    const at = pill.getBoundingClientRect();
    scroller.scrollLeft += at.left - box.left - (box.width - at.width) / 2;
  }, [current]);

  useEffect(() => {
    const scroller = ref.current;
    if (!scroller) return;
    const measure = () => {
      const start = scroller.scrollLeft <= 4;
      const end =
        scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 4;
      setEdges((prev) =>
        prev.start === start && prev.end === end ? prev : { start, end },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    scroller.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      scroller.removeEventListener("scroll", measure);
    };
  }, []);

  return { ref, ...edges };
}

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
  const { ref, start, end } = useScrollEdges(active?.href);

  const crumbs: Crumb[] = [{ label: t("home"), href: "/" }];
  if (!active || active.key === "overview") {
    crumbs.push({ label: t("title") });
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
        ref={ref}
        aria-label={t("label")}
        className="relative -mx-4 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:-mx-1 sm:px-1"
        style={{
          // A faded edge says there are more pages on that side.
          maskImage: `linear-gradient(to right, ${start ? "#000" : "transparent"}, #000 48px, #000 calc(100% - 48px), ${end ? "#000" : "transparent"})`,
        }}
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
