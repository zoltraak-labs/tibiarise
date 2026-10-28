"use client";

import { LogoIcon } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { signInGoogleAction } from "@/app/actions/auth.action";
import { Link } from "@/i18n/routing";

const SPARK = "M6 0l1.3 4.2L11.5 6 7.3 7.3 6 12 4.7 7.3.5 6l4.2-1.8z";
const GRID_MASK = "radial-gradient(70% 80% at 50% 0%, #000, transparent 75%)";
const PERKS = ["profit", "parties", "overlay", "verify"] as const;

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5">
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A11.6 11.6 0 0 0 12 0 12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"
      />
    </svg>
  );
}

/** Sign-in card: what the account unlocks and the Google button. */
export function LoginCard({ callbackUrl }: { callbackUrl: string }) {
  const t = useTranslations("LoginPage");
  const [pending, startTransition] = useTransition();

  return (
    <div className="mx-auto flex w-full max-w-[1200px] justify-center px-4 pt-6 pb-16 sm:px-8 sm:pt-10">
      <section
        aria-labelledby="login-title"
        className="relative flex w-full max-w-[520px] flex-col items-center gap-6 overflow-hidden rounded-[36px] bg-paper-2 px-6 pt-14 pb-10 text-center shadow-[var(--shadow)] sm:px-10"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(70% 70% at 50% 0%, color-mix(in srgb, var(--brand) 22%, transparent), transparent 70%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(var(--map-grid) 1px, transparent 1px), linear-gradient(90deg, var(--map-grid) 1px, transparent 1px)",
            backgroundSize: "32px 32px",
            backgroundPosition: "center top",
            maskImage: GRID_MASK,
            WebkitMaskImage: GRID_MASK,
          }}
        />

        <div className="relative">
          <LogoIcon size={56} />
          <svg
            aria-hidden="true"
            viewBox="0 0 12 12"
            className="twinkle absolute -top-3 -right-4 size-4 fill-brand"
          >
            <path d={SPARK} />
          </svg>
        </div>

        <div className="relative flex flex-col gap-2">
          <span className="mx-auto rounded-full bg-paper-3 px-3 py-1 text-[13px] text-ink-2">
            {t("eyebrow")}
          </span>
          <h1
            id="login-title"
            className="font-display text-[40px] leading-[1.05] font-semibold tracking-[-0.025em] text-ink sm:text-[44px]"
          >
            {t("title")}
          </h1>
          <p className="text-[15px] text-ink-2">{t("description")}</p>
        </div>

        <ul className="relative flex w-full flex-col gap-1.5 text-left">
          {PERKS.map((perk) => (
            <li
              key={perk}
              className="flex items-center gap-3 rounded-[16px] bg-paper-3 px-4 py-3 text-[14px] text-ink"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 12 12"
                className="size-3 shrink-0 fill-brand-text"
              >
                <path d={SPARK} />
              </svg>
              {t(`perks.${perk}`)}
            </li>
          ))}
        </ul>

        <button
          type="button"
          disabled={pending}
          onClick={() => startTransition(() => signInGoogleAction(callbackUrl))}
          className="press relative inline-flex h-12 w-full cursor-pointer items-center justify-center gap-3 rounded-full bg-brand px-6 text-[16px] font-semibold text-[#0d0e10] transition-[filter,transform] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] disabled:cursor-wait disabled:opacity-70"
        >
          <span className="flex size-7 items-center justify-center rounded-full bg-white">
            <GoogleMark />
          </span>
          {t("google")}
        </button>

        <p className="relative text-[13px] text-ink-2">
          {t.rich("legal", {
            terms: (chunks) => (
              <Link
                href="/terms"
                className="text-ink underline underline-offset-2"
              >
                {chunks}
              </Link>
            ),
            privacy: (chunks) => (
              <Link
                href="/privacy"
                className="text-ink underline underline-offset-2"
              >
                {chunks}
              </Link>
            ),
          })}
        </p>

        <Link
          href="/"
          className="relative inline-flex min-h-11 items-center text-[14px] text-ink-2 hover:text-ink"
        >
          {t("back")}
        </Link>
      </section>
    </div>
  );
}
