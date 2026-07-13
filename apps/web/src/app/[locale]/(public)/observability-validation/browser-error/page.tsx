import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import {
  OBSERVABILITY_VALIDATION_COOKIE,
  verifyValidationSession,
} from "@/lib/observability-validation";
import { BrowserErrorTrigger } from "./browser-error-trigger";

export const dynamic = "force-dynamic";

export default async function ObservabilityValidationBrowserPage() {
  const session = (await cookies()).get(OBSERVABILITY_VALIDATION_COOKIE)?.value;
  if (!(await verifyValidationSession(session))) notFound();

  return <BrowserErrorTrigger />;
}
