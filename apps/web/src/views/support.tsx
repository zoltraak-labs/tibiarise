"use client";

import {
  ArrowRightIcon as ArrowRight,
  HeartIcon as Heart,
  ChatCircleIcon as MessageSquare,
} from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";

const KOFI_URL = "https://ko-fi.com/gitlherme";
const DISCORD_URL = "https://discord.gg/BAZDE29Eyf";

export default function SupportView() {
  const t = useTranslations("SupportPage");

  return (
    <div className="px-8 py-[60px] min-h-dvh">
      <div className="max-w-[520px] mx-auto text-center">
        {/* Heading */}
        <h1 className="text-[34px] font-light tracking-[-0.03em] text-ink mb-5">
          {t.rich("title", {
            brand: (chunks) => (
              <strong className="font-medium">{chunks}</strong>
            ),
          })}
        </h1>

        {/* Intro */}
        <p className="text-[14px] text-ink-2 leading-[1.7] mb-3">
          {t.rich("message1", {
            kofi: (chunks) => (
              <Link
                href={KOFI_URL}
                target="_blank"
                className="text-sage font-medium hover:underline"
              >
                {chunks}
              </Link>
            ),
          })}
        </p>
        <p className="text-[14px] text-ink-2 leading-[1.7] mb-7">
          {t("message2")}
        </p>

        {/* Action cards */}
        <div className="flex flex-col gap-3">
          <Link
            href={KOFI_URL}
            target="_blank"
            className="group flex items-center gap-3.5 text-left bg-paper-2 border border-border rounded-md px-6 py-5 hover:border-border-strong transition-colors"
          >
            <div className="flex items-center justify-center shrink-0 w-10 h-10 rounded-sm bg-sage-light">
              <Heart
                className="w-[18px] h-[18px] text-sage"
                strokeWidth={1.5}
              />
            </div>
            <div>
              <div className="text-[14px] font-medium text-ink mb-[3px]">
                {t("kofiCardTitle")}
              </div>
              <div className="text-[13px] text-ink-3">
                {t("kofiCardDescription")}
              </div>
            </div>
            <ArrowRight
              className="ml-auto w-3.5 h-3.5 text-ink/30 transition-transform group-hover:translate-x-0.5"
              strokeWidth={1.5}
            />
          </Link>

          <Link
            href={DISCORD_URL}
            target="_blank"
            className="group flex items-center gap-3.5 text-left bg-paper-2 border border-border rounded-md px-6 py-5 hover:border-border-strong transition-colors"
          >
            <div className="flex items-center justify-center shrink-0 w-10 h-10 rounded-sm bg-sage-light">
              <MessageSquare
                className="w-[18px] h-[18px] text-sage"
                strokeWidth={1.5}
              />
            </div>
            <div>
              <div className="text-[14px] font-medium text-ink mb-[3px]">
                {t("discordCardTitle")}
              </div>
              <div className="text-[13px] text-ink-3">
                {t("discordCardDescription")}
              </div>
            </div>
            <ArrowRight
              className="ml-auto w-3.5 h-3.5 text-ink/30 transition-transform group-hover:translate-x-0.5"
              strokeWidth={1.5}
            />
          </Link>
        </div>
      </div>
    </div>
  );
}
