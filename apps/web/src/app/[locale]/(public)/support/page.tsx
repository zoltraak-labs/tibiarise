"use client";

import { Link } from "@/i18n/routing";
import { useTranslations } from "next-intl";

export default function About() {
  const t = useTranslations("SupportPage");

  return (
    <div className="px-8 py-6 pb-12 min-h-dvh max-w-[740px]">
      {/* Breadcrumb */}
      <div className="font-mono text-[11px] text-muted-foreground flex items-center gap-1.5 mb-3">
        <Link href="/" className="text-sage hover:underline">Home</Link>
        <span>›</span>
        <span>{t("title")}</span>
      </div>

      {/* Header */}
      <div className="pb-6 mb-8 border-b border-border/50">
        <h1 className="text-[34px] font-light tracking-[-0.03em] text-foreground mb-2">
          Support <strong className="font-medium">TibiaRise</strong>
        </h1>
        <p className="text-[14px] text-muted-foreground leading-relaxed">
          TibiaRise is a free tool built and maintained by one developer.
        </p>
      </div>

      {/* Content sections */}
      <div className="flex flex-col gap-4">
        {/* Ko-fi message */}
        <div className="bg-card border border-border/60 rounded-[var(--radius-md)] p-5">
          <div className="font-mono text-[9px] tracking-[0.1em] uppercase text-muted-foreground mb-3">Donate</div>
          <p className="text-[14px] text-muted-foreground leading-relaxed">
            {t.rich("message1", {
              kofi: (chunks) => (
                <Link
                  href="https://ko-fi.com/gitlherme"
                  target="_blank"
                  className="text-sage font-medium hover:underline"
                >
                  {chunks}
                </Link>
              ),
            })}
          </p>
        </div>

        {/* In-game letters */}
        <div className="bg-card border border-border/60 rounded-[var(--radius-md)] p-5">
          <div className="font-mono text-[9px] tracking-[0.1em] uppercase text-muted-foreground mb-3">In-game</div>
          <p className="text-[14px] text-muted-foreground leading-relaxed">
            {t("message2")}
          </p>
        </div>

        {/* Discord */}
        <div className="bg-card border border-border/60 rounded-[var(--radius-md)] p-5">
          <div className="font-mono text-[9px] tracking-[0.1em] uppercase text-muted-foreground mb-3">Community</div>
          <p className="text-[14px] text-muted-foreground leading-relaxed">
            {t.rich("message3", {
              discord: (chunks) => (
                <Link
                  href="https://discord.gg/BAZDE29Eyf"
                  className="text-sage font-medium hover:underline"
                >
                  {chunks}
                </Link>
              ),
            })}
          </p>
        </div>
      </div>
    </div>
  );
}
