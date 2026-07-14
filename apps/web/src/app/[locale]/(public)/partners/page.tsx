import {
  ArrowRight,
  CheckCircle,
  ShieldCheck,
} from "@phosphor-icons/react/dist/ssr";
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

export default async function PartnersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Partnerships.page");
  const principles = t.raw("principles") as string[];

  return (
    <main className="mx-auto min-h-dvh max-w-[960px] px-4 py-10 sm:px-8 sm:py-14">
      <div className="mb-10 max-w-[680px]">
        <div className="mb-3 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-sage">
          {t("eyebrow")}
        </div>
        <h1 className="text-[clamp(34px,5vw,56px)] font-light leading-[1.05] tracking-[-0.035em] text-ink">
          {t("title")}
        </h1>
        <p className="mt-5 text-[15px] leading-relaxed text-ink-2">
          {t("description")}
        </p>
      </div>

      <div className="grid gap-[14px] md:grid-cols-2">
        <section className="rounded-md border border-border bg-paper-2 p-6">
          <ShieldCheck
            size={24}
            className="mb-4 text-sage"
            aria-hidden="true"
          />
          <h2 className="text-[18px] font-medium text-ink">
            {t("principlesTitle")}
          </h2>
          <ul className="mt-4 space-y-3">
            {principles.map((principle) => (
              <li
                key={principle}
                className="flex gap-2.5 text-[13px] leading-relaxed text-ink-2"
              >
                <CheckCircle
                  size={16}
                  className="mt-0.5 shrink-0 text-sage"
                  aria-hidden="true"
                />
                {principle}
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col rounded-md border border-border bg-paper-2 p-6">
          <div className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-ink-3">
            {t("formatLabel")}
          </div>
          <h2 className="mt-2 text-[18px] font-medium text-ink">
            {t("formatTitle")}
          </h2>
          <p className="mt-3 flex-1 text-[13px] leading-relaxed text-ink-2">
            {t("formatDescription")}
          </p>
          <a
            href="mailto:contact@tibiarise.app?subject=TibiaRise%20partnership"
            className="mt-6 inline-flex w-fit items-center gap-2 rounded-sm bg-ink px-4 py-2.5 text-[13px] font-medium text-paper transition-opacity hover:opacity-90"
          >
            {t("contactCta")}
            <ArrowRight size={15} aria-hidden="true" />
          </a>
        </section>
      </div>
    </main>
  );
}
