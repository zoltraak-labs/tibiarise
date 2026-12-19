import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Faisca } from "@/components/pet/riseling";
import { isRiselingsEnabled } from "@/domains/pet/flag";
import { DocumentTitle } from "./document-title";

const PILL =
  "inline-flex min-h-11 items-center justify-center rounded-full px-5 text-[15px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]";

/**
 * Shared 404 body: says what happened and offers the next step.
 * `primary` picks the main way back (public home or the account area).
 */
export async function NotFoundState({
  primary = "home",
}: {
  primary?: "home" | "dashboard";
}) {
  const riselings = isRiselingsEnabled();
  const t = await getTranslations("ErrorStates.notFound");
  const tr = riselings ? await getTranslations("Riselings") : null;
  // Plain next/link: the [locale] 404 renders outside the intl client provider.
  const locale = await getLocale();

  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-[1200px] items-center justify-center px-4 py-16 sm:px-8">
      <DocumentTitle title={`${t("title")} · tibiarise`} />
      <div className="flex w-full max-w-[560px] flex-col items-center gap-6 rounded-[32px] bg-paper-2 px-6 py-12 text-center shadow-[var(--shadow)] sm:px-12">
        {tr ? (
          <Faisca variant="faisca_fala" size={128} alt={tr("notFound.alt")} />
        ) : (
          <svg
            aria-hidden="true"
            viewBox="0 0 12 12"
            className="size-8 text-brand-text"
          >
            <path
              d="M6 0l1.3 4.2L11.5 6 7.3 7.3 6 12 4.7 7.3.5 6l4.2-1.8z"
              fill="currentColor"
            />
          </svg>
        )}
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-[44px] leading-[1.05] font-medium tracking-[-0.02em] text-ink">
            {tr ? tr("notFound.title") : t("title")}
          </h1>
          <p className="text-[15px] text-ink-2">{t("description")}</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          {primary === "dashboard" ? (
            <Link
              href={`/${locale}/dashboard`}
              className={`${PILL} bg-brand text-[#0d0e10]`}
            >
              {t("goToDashboard")}
            </Link>
          ) : (
            <Link
              href={`/${locale}`}
              className={`${PILL} bg-brand text-[#0d0e10]`}
            >
              {t("goHome")}
            </Link>
          )}
          <Link
            href={`/${locale}/world`}
            className={`${PILL} bg-paper-3 text-ink`}
          >
            {t("browseRankings")}
          </Link>
        </div>
      </div>
    </div>
  );
}
