"use client";

import { Logo } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";

const DISCORD_URL = "https://discord.gg/BAZDE29Eyf";
const CONTACT_EMAIL = "contact@tibiarise.app";

type FooterLink =
  | { key: string; href: string; external?: boolean }
  | { key: string; action: "cookies" };

const SITEMAP: { key: string; links: FooterLink[] }[] = [
  {
    key: "product",
    links: [
      { key: "explore", href: "/" },
      { key: "rankings", href: "/world" },
      { key: "streamers", href: "/streamers" },
      { key: "companion", href: "/companion" },
      { key: "partners", href: "/partners" },
      { key: "retrospectibia", href: "/retrospectibia" },
    ],
  },
  {
    key: "tools",
    links: [
      { key: "arsenal", href: "/tools" },
      { key: "charmFinder", href: "/tools/charm-finder" },
      { key: "lootSplit", href: "/tools/loot-split" },
      { key: "compare", href: "/tools/compare-characters" },
      { key: "simulator", href: "/tools/experience-simulator" },
      { key: "bossCompanion", href: "/tools/boss-companion" },
    ],
  },
  {
    key: "community",
    links: [
      { key: "support", href: "/support" },
      { key: "discord", href: DISCORD_URL, external: true },
      { key: "contact", href: `mailto:${CONTACT_EMAIL}`, external: true },
    ],
  },
  {
    key: "legal",
    links: [
      { key: "privacy", href: "/privacy" },
      { key: "terms", href: "/terms" },
      { key: "cookies", action: "cookies" },
    ],
  },
];

const linkClass =
  "rounded-sm text-sm text-ink-2 transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand";

const creditClass =
  "font-medium text-ink-2 underline-offset-2 hover:text-ink hover:underline";

/**
 * Site footer: brand blurb, a four-column sitemap, the trademark and data
 * credits, and an oversized wordmark that bleeds off the bottom edge.
 */
export function SiteFooter() {
  const t = useTranslations("Footer");

  const external = (href: string) => (chunks: React.ReactNode) => (
    <a href={href} target="_blank" rel="noreferrer" className={creditClass}>
      {chunks}
    </a>
  );

  return (
    <footer className="relative mt-24 overflow-hidden border-t border-line pb-24 lg:pb-0">
      <div className="mx-auto max-w-[1200px] px-4 pt-14 sm:px-8 lg:pt-20">
        <div className="grid gap-12 lg:grid-cols-[minmax(220px,320px)_minmax(0,1fr)] lg:gap-16">
          <div className="max-w-[340px]">
            <Link
              href="/"
              aria-label={t("homeLabel")}
              className="inline-flex rounded-[12px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
            >
              <Logo size={32} />
            </Link>
            <p className="mt-5 text-[15px] leading-relaxed text-ink-2">
              {t("tagline")}
            </p>
          </div>

          <nav
            aria-label={t("sitemapLabel")}
            className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-4 lg:ml-auto lg:gap-x-10 xl:gap-x-14"
          >
            {SITEMAP.map((group) => (
              <div key={group.key}>
                <h2 className="text-[13px] font-medium text-ink">
                  {t(`groups.${group.key}`)}
                </h2>
                <ul className="mt-4 flex flex-col gap-3">
                  {group.links.map((link) => (
                    <li key={link.key}>
                      {"action" in link ? (
                        <button
                          type="button"
                          onClick={() =>
                            window.dispatchEvent(
                              new CustomEvent(
                                "tibiarise-open-cookie-preferences",
                              ),
                            )
                          }
                          className={`${linkClass} cursor-pointer text-left`}
                        >
                          {t(`links.${link.key}`)}
                        </button>
                      ) : link.external ? (
                        <a
                          href={link.href}
                          target={
                            link.href.startsWith("http") ? "_blank" : undefined
                          }
                          rel="noreferrer"
                          className={linkClass}
                        >
                          {t(`links.${link.key}`)}
                        </a>
                      ) : (
                        <Link href={link.href} className={linkClass}>
                          {t(`links.${link.key}`)}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-line pt-6 text-xs leading-relaxed text-ink-3 lg:mt-20 lg:flex-row lg:items-start lg:justify-between lg:gap-10">
          <p className="shrink-0">
            © {new Date().getFullYear()} TibiaRise · {t("madeWith")}{" "}
            <a
              href="https://github.com/gitlherme"
              target="_blank"
              rel="noreferrer"
              className={creditClass}
            >
              gitlherme
            </a>
          </p>
          <div className="flex max-w-[640px] flex-col gap-1.5 lg:text-right">
            <p>
              {t.rich("tibia", {
                tibia: external("https://tibia.com"),
                cip: external("https://www.cipsoft.com/en/"),
              })}
            </p>
            <p>
              {t.rich("thanks", {
                data: external("https://tibiadata.com/"),
                wiki: external("https://www.tibiawiki.com.br/"),
                trade: external("https://tibiatrade.gg/"),
              })}
            </p>
          </div>
        </div>
      </div>

      {/* Decorative wordmark, cut by the bottom edge. */}
      <div
        aria-hidden="true"
        className="pointer-events-none mx-auto mt-8 h-[0.7em] max-w-[1200px] select-none overflow-hidden px-4 text-center font-display text-[clamp(4.5rem,21vw,16rem)] font-semibold leading-none tracking-[-0.045em] text-[color-mix(in_srgb,var(--ink)_8%,transparent)] sm:px-8"
        style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
      >
        TibiaRise
      </div>
    </footer>
  );
}
