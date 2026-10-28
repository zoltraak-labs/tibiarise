import { getTranslations, setRequestLocale } from "next-intl/server";
import { buildLocalizedMetadata } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Partnerships.page" });

  return buildLocalizedMetadata({
    locale,
    path: "/partners",
    title: t("metaTitle"),
    description: t("metaDescription"),
  });
}

const DISPLAY = { fontVariationSettings: "'SOFT' 100, 'opsz' 144" };

export default async function PartnersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Partnerships.page");
  const principles = t.raw("principles") as string[];
  const [titleHead, titleTail] = t("title").split(/(?<=,)\s*/);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[1200px] flex-col gap-4 px-4 pb-16 sm:px-8">
      <section className="flex flex-col gap-3.5 px-1 pb-4 pt-10">
        <span className="self-start rounded-full bg-paper-3 px-3 py-[5px] text-[13px] text-ink-3">
          {t("eyebrow")}
        </span>
        <h1
          className="font-display text-[clamp(44px,6.5vw,76px)] font-semibold leading-[0.98] tracking-[-0.03em] text-ink"
          style={DISPLAY}
        >
          {titleHead}
          {titleTail && (
            <>
              <br />
              {titleTail}
            </>
          )}
        </h1>
        <p className="max-w-[560px] text-[17px] text-ink-3">
          {t("description")}
        </p>
      </section>

      <div className="flex flex-wrap items-stretch gap-4">
        <section
          aria-labelledby="partners-how"
          className="min-w-0 flex-[1_1_380px] rounded-[32px] bg-paper-2 p-7 shadow-[var(--shadow)]"
        >
          <h2
            id="partners-how"
            className="font-display text-[24px] font-semibold tracking-[-0.015em] text-ink"
            style={DISPLAY}
          >
            {t("principlesTitle")}
          </h2>
          <ul className="mt-4 flex flex-col gap-3">
            {principles.map((principle) => (
              <li key={principle} className="flex items-start gap-3 text-ink">
                <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-tint text-brand-text">
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 12 12"
                    aria-hidden="true"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M2.5 6.2l2.3 2.3 4.7-5" />
                  </svg>
                </span>
                <span>{principle}</span>
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="partners-format"
          className="flex min-w-0 flex-[1.2_1_440px] flex-col gap-4 rounded-[32px] bg-paper-2 p-7 shadow-[var(--shadow)]"
        >
          <h2
            id="partners-format"
            className="font-display text-[24px] font-semibold tracking-[-0.015em] text-ink"
            style={DISPLAY}
          >
            {t("formatTitle")}
          </h2>
          <div className="flex flex-wrap items-center gap-4 rounded-3xl bg-paper-3 px-5 py-[18px]">
            <span className="flex size-12 items-center justify-center rounded-[14px] border-[1.5px] border-dashed border-ink-4 text-[11px] text-ink-3">
              {t("cardPreview.logo")}
            </span>
            <span className="min-w-[180px] flex-1">
              <span className="block text-[11px] uppercase tracking-[0.08em] text-ink-3">
                {t("cardPreview.label")}
              </span>
              <span className="block font-semibold text-ink">
                {t("cardPreview.name")}
              </span>
              <span className="block text-[13px] text-ink-3">
                {t("cardPreview.message")}
              </span>
            </span>
            <span className="inline-flex h-9 items-center rounded-full bg-paper-2 px-3.5 text-[13px] text-ink">
              {t("cardPreview.cta")} ↗
            </span>
          </div>
          <p className="text-[14px] text-ink-3">{t("formatDescription")}</p>
          <a
            href="mailto:contact@tibiarise.app?subject=TibiaRise%20partnership"
            className="press mt-auto inline-flex h-[46px] items-center self-start rounded-full bg-brand px-[22px] font-semibold text-[#0D0E10] hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            {t("contactCta")}
          </a>
        </section>
      </div>
    </div>
  );
}
