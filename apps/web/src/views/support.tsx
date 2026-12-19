"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { track } from "@/lib/analytics";

const KOFI_URL = "https://ko-fi.com/gitlherme";
const DISCORD_URL = "https://discord.gg/BAZDE29Eyf";

/**
 * The character that receives in-game letters, set per environment. While it
 * is empty the card shows no "see recipient" button, so nothing is guessed.
 */
const LETTER_RECIPIENT = process.env.NEXT_PUBLIC_SUPPORT_LETTER_RECIPIENT ?? "";

const HEART =
  "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z";

export default function SupportView() {
  const t = useTranslations("SupportPage.page");
  const [showRecipient, setShowRecipient] = useState(false);
  const [copied, setCopied] = useState(false);

  const ways = [
    {
      key: "kofi",
      name: t("kofiName"),
      desc: t("kofiDesc"),
      cta: t("kofiCta"),
      href: KOFI_URL,
      icon: "M5 8h11v6a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5z M16 10h1.5a2.5 2.5 0 0 1 0 5H16 M8 3v2 M11 3v2",
      tone: "bg-[#FFEDE3] text-[#B94A14] dark:bg-[#2E1D14] dark:text-[#FFA676]",
    },
    {
      key: "letter",
      name: t("letterName"),
      desc: t("letterDesc"),
      cta: t("letterCta"),
      href: null,
      icon: "M4 6h16v12H4z M4 7l8 6 8-6",
      tone: "bg-gold-tint text-gold-text",
    },
    {
      key: "discord",
      name: t("discordName"),
      desc: t("discordDesc"),
      cta: t("discordCta"),
      href: DISCORD_URL,
      icon: "M7 17l-2 3V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H8z M9 10h.01 M15 10h.01",
      tone: "bg-brand-tint text-brand-text",
    },
  ];

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[1000px] flex-col gap-4 px-4 pb-16 pt-2 sm:px-8">
      <section
        className="flex flex-col items-center gap-3.5 rounded-[36px] bg-paper-2 px-6 py-14 text-center shadow-[var(--shadow)] sm:px-10"
        style={{
          backgroundImage:
            "radial-gradient(60% 90% at 50% 0%, color-mix(in srgb, var(--brand) 22%, transparent), transparent 70%)",
        }}
      >
        <span className="flex size-16 items-center justify-center rounded-[20px] bg-brand">
          <svg
            width="30"
            height="30"
            viewBox="0 0 24 24"
            aria-hidden="true"
            fill="none"
            stroke="#0D0E10"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d={HEART} />
          </svg>
        </span>
        <h1
          className="font-display text-[clamp(38px,6vw,54px)] font-semibold leading-[1.05] tracking-[-0.025em] text-ink"
          style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
        >
          {t("heading")}
        </h1>
        <p className="max-w-[520px] text-[17px] text-ink-3">{t("intro")}</p>
      </section>

      <ul className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-4">
        {ways.map((w) => {
          const body = (
            <>
              <span
                className={`flex size-12 items-center justify-center rounded-2xl ${w.tone}`}
              >
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d={w.icon} />
                </svg>
              </span>
              <span
                className="font-display text-[24px] font-semibold tracking-[-0.015em]"
                style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
              >
                {w.name}
              </span>
              <span className="text-[14px] text-ink-3">{w.desc}</span>
              {w.key === "letter" && !LETTER_RECIPIENT ? null : w.key ===
                "letter" ? (
                <div className="mt-auto flex flex-col items-start gap-2">
                  <button
                    type="button"
                    aria-expanded={showRecipient}
                    onClick={() => {
                      setShowRecipient(true);
                      track("support_link_clicked", { target: "letter" });
                    }}
                    className="inline-flex h-11 cursor-pointer items-center rounded-full bg-paper-3 px-4 text-[14px]"
                  >
                    {w.cta} →
                  </button>
                  {showRecipient && (
                    <p className="flex flex-wrap items-center gap-2 text-[14px] text-ink">
                      <span>
                        {t("letterTo")}{" "}
                        <strong className="font-semibold">
                          {LETTER_RECIPIENT}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(LETTER_RECIPIENT);
                          setCopied(true);
                        }}
                        className="cursor-pointer text-[13px] text-brand-text underline-offset-2 hover:underline"
                      >
                        {copied ? t("letterCopied") : t("letterCopy")}
                      </button>
                    </p>
                  )}
                </div>
              ) : (
                w.cta && (
                  <span className="mt-auto inline-flex h-11 items-center self-start rounded-full bg-paper-3 px-4 text-[14px]">
                    {w.cta} →
                  </span>
                )
              )}
            </>
          );
          const card =
            "flex h-full flex-col gap-3 rounded-[32px] bg-paper-2 p-[26px] text-ink shadow-[var(--shadow)]";
          return (
            <li key={w.key}>
              {w.href ? (
                <a
                  href={w.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    track("support_link_clicked", {
                      target: w.key === "kofi" ? "kofi" : "discord",
                    })
                  }
                  className={`${card} lift focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand`}
                >
                  {body}
                </a>
              ) : (
                <div className={card}>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
