import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Link } from "@/i18n/routing";

interface LegalSection {
  title: string;
  content: ReactNode;
}

const CRUMB_LINK =
  "inline-flex min-h-11 items-center rounded-full text-ink-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:min-h-8";

const BODY_CLASS = "mt-3 text-[16px] leading-[1.75] text-ink-2 text-pretty";

export const LEGAL_INLINE_LINK =
  "text-ink underline decoration-ink-4 underline-offset-2 hover:decoration-ink";

/**
 * Long-form legal text (privacy policy, terms of use): one breadcrumb, a
 * Fraunces title and a ~760px readable column inside the 1200px container.
 */
export async function LegalDocument({
  title,
  updatedAt,
  introduction,
  sections,
}: {
  title: string;
  updatedAt: string;
  introduction: string;
  sections: LegalSection[];
}) {
  const general = await getTranslations("General");

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 pb-20 sm:px-8">
      <nav aria-label={general("breadcrumbLabel")} className="px-1 pt-4">
        <ol className="flex flex-wrap items-center gap-x-1.5 text-[13px] text-ink-2">
          <li className="flex items-center gap-x-1.5">
            <Link href="/" className={CRUMB_LINK}>
              {general("home")}
            </Link>
            <span aria-hidden="true">›</span>
          </li>
          <li aria-current="page" className="text-ink">
            {title}
          </li>
        </ol>
      </nav>

      <article className="mx-auto mt-6 max-w-[760px] sm:mt-10">
        <header>
          <h1
            className="font-display text-[44px] font-semibold leading-[1.05] tracking-[-0.025em] text-ink text-balance sm:text-[56px]"
            style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
          >
            {title}
          </h1>
          <p className="mt-3 text-[14px] text-ink-2">{updatedAt}</p>
        </header>

        <p className="mt-8 text-[17px] leading-[1.7] text-ink text-pretty">
          {introduction}
        </p>

        <div className="mt-10 flex flex-col gap-9">
          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-[22px] font-semibold leading-[1.3] tracking-[-0.015em] text-ink sm:text-[24px]">
                {section.title}
              </h2>
              {typeof section.content === "string" ? (
                <p className={BODY_CLASS}>{section.content}</p>
              ) : (
                <div className={BODY_CLASS}>{section.content}</div>
              )}
            </section>
          ))}
        </div>
      </article>
    </div>
  );
}
