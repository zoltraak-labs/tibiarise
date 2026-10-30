import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";

const SPARK = "M6 0l1.3 4.2L11.5 6 7.3 7.3 6 12 4.7 7.3.5 6l4.2-1.8z";

/** Dark in both themes, like the Companion page it points to. */
export async function CompanionBanner() {
  const t = await getTranslations("Homepage.companion");

  return (
    <Link
      href="/companion"
      data-reveal=""
      className="lift group relative flex flex-wrap items-center gap-x-6 gap-y-4 overflow-hidden rounded-[32px] bg-[#0D0E10] px-6 py-6 text-[#F2F2EF] shadow-[var(--shadow)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:px-8"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-24 size-80 rounded-full bg-[radial-gradient(closest-side,rgba(140,141,255,0.45),transparent)]"
      />
      <span
        aria-hidden="true"
        className="relative flex size-14 shrink-0 items-center justify-center rounded-[18px] bg-[#8C8DFF]"
      >
        <svg
          width="26"
          height="26"
          viewBox="0 0 12 12"
          className="fill-[#0D0E10]"
        >
          <path d={SPARK} />
        </svg>
      </span>
      <span className="relative flex min-w-[240px] flex-1 flex-col gap-1">
        <span className="text-[12px] font-medium uppercase tracking-[0.12em] text-[#A9AAFF]">
          {t("eyebrow")}
        </span>
        <span
          className="font-display text-[clamp(22px,3vw,30px)] font-semibold leading-[1.1] tracking-[-0.02em]"
          style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
        >
          {t("title")}
        </span>
        <span className="text-[14px] text-[#9A9DA5]">{t("description")}</span>
      </span>
      <span className="relative inline-flex h-11 items-center gap-2 rounded-full bg-[#8C8DFF] px-5 text-[14px] font-semibold text-[#0D0E10] transition-transform duration-300 group-hover:translate-x-0.5">
        {t("cta")}
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 12h14 M13 6l6 6-6 6" />
        </svg>
      </span>
    </Link>
  );
}
