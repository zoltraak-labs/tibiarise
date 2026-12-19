import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import {
  LEGAL_INLINE_LINK,
  LegalDocument,
} from "@/components/legal/legal-document";
import { Link } from "@/i18n/routing";
import { buildLocalizedMetadata } from "@/lib/seo";

const SIGNPATH_IO = "https://signpath.io";
const SIGNPATH_FOUNDATION = "https://signpath.org";
const MAINTAINER_GITHUB = "https://github.com/gitlherme";

function externalLink(href: string) {
  return (chunks: ReactNode) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={LEGAL_INLINE_LINK}
    >
      {chunks}
    </a>
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "CodeSigningPolicy" });

  return buildLocalizedMetadata({
    locale,
    path: "/code-signing",
    title: `${t("title")} | tibiarise`,
    description: t("introduction"),
  });
}

export default async function CodeSigningPolicyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("CodeSigningPolicy");

  return (
    <LegalDocument
      title={t("title")}
      updatedAt={t("updatedAt")}
      introduction={t("introduction")}
      sections={[
        {
          title: t("provider.title"),
          content: t.rich("provider.content", {
            signpathIo: externalLink(SIGNPATH_IO),
            signpathFoundation: externalLink(SIGNPATH_FOUNDATION),
          }),
        },
        {
          title: t("signed.title"),
          content: t("signed.content"),
        },
        {
          title: t("roles.title"),
          content: (
            <ul className="flex flex-col gap-2">
              <li>
                {t.rich("roles.authors", {
                  github: externalLink(MAINTAINER_GITHUB),
                })}
              </li>
              <li>
                {t.rich("roles.reviewers", {
                  github: externalLink(MAINTAINER_GITHUB),
                })}
              </li>
              <li>
                {t.rich("roles.approvers", {
                  github: externalLink(MAINTAINER_GITHUB),
                })}
              </li>
            </ul>
          ),
        },
        {
          title: t("privacy.title"),
          content: t.rich("privacy.content", {
            privacy: (chunks) => (
              <Link href="/privacy" className={LEGAL_INLINE_LINK}>
                {chunks}
              </Link>
            ),
          }),
        },
      ]}
    />
  );
}
