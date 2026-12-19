import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import {
  OBSERVABILITY_VALIDATION_COOKIE,
  verifyValidationSession,
} from "@/lib/observability-validation";
import { buildLocalizedMetadata } from "@/lib/seo";
import { BrowserErrorTrigger } from "./browser-error-trigger";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return buildLocalizedMetadata({
    locale,
    path: "/observability-validation/browser-error",
    title: "Observability validation | tibiarise",
    description: "Internal observability validation route.",
    index: false,
    follow: false,
  });
}

export default async function ObservabilityValidationBrowserPage() {
  const session = (await cookies()).get(OBSERVABILITY_VALIDATION_COOKIE)?.value;
  if (!(await verifyValidationSession(session))) notFound();

  return <BrowserErrorTrigger />;
}
