"use client";

import { ArrowRight, LockKey, Wrench } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";

export function FeaturesSection() {
  const t = useTranslations("Homepage.Paths");

  return (
    <section className="border-t border-border/50 px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 max-w-2xl">
          <h2 className="text-balance text-[clamp(28px,4vw,44px)] font-light leading-tight tracking-[-0.03em] text-foreground">
            {t("title")}
          </h2>
          <p className="mt-3 max-w-[65ch] text-sm leading-relaxed text-ink">
            {t("description")}
          </p>
        </div>

        <div className="overflow-hidden rounded-[var(--radius-md)] border border-border bg-paper-2 md:grid md:grid-cols-[1.2fr_0.8fr]">
          <Link
            href="/tools"
            className="group flex min-h-[220px] flex-col justify-between gap-8 border-b border-border p-6 transition-colors hover:bg-paper-3 md:border-b-0 md:border-r md:p-8"
          >
            <div>
              <div className="mb-5 flex items-center justify-between gap-4">
                <span className="flex h-11 w-11 items-center justify-center rounded-[var(--radius-sm)] bg-sage-light text-sage">
                  <Wrench size={20} weight="duotone" />
                </span>
                <span className="rounded-full border border-sage-mid/40 bg-sage-light px-3 py-1 font-mono text-[10px] font-medium text-sage">
                  {t("public.badge")}
                </span>
              </div>
              <h3 className="text-xl font-medium tracking-[-0.02em] text-foreground">
                {t("public.title")}
              </h3>
              <p className="mt-2 max-w-[55ch] text-sm leading-relaxed text-ink">
                {t("public.description")}
              </p>
            </div>
            <span className="inline-flex items-center gap-2 text-sm font-medium text-sage">
              {t("public.cta")}
              <ArrowRight
                size={16}
                className="transition-transform group-hover:translate-x-1"
              />
            </span>
          </Link>

          <Link
            href="/dashboard"
            className="group flex min-h-[220px] flex-col justify-between gap-8 p-6 transition-colors hover:bg-paper-3 md:p-8"
          >
            <div>
              <div className="mb-5 flex items-center justify-between gap-4">
                <span className="flex h-11 w-11 items-center justify-center rounded-[var(--radius-sm)] bg-paper-3 text-ink-2">
                  <LockKey size={20} weight="duotone" />
                </span>
                <span className="rounded-full border border-border bg-paper px-3 py-1 font-mono text-[10px] font-medium text-ink-3">
                  {t("account.badge")}
                </span>
              </div>
              <h3 className="text-xl font-medium tracking-[-0.02em] text-foreground">
                {t("account.title")}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink">
                {t("account.description")}
              </p>
            </div>
            <span className="inline-flex items-center gap-2 text-sm font-medium text-ink-2">
              {t("account.cta")}
              <ArrowRight
                size={16}
                className="transition-transform group-hover:translate-x-1"
              />
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}
