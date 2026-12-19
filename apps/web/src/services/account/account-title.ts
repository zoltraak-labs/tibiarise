import { getTranslations } from "next-intl/server";

type AccountSection =
  | "overview"
  | "profit"
  | "parties"
  | "settings"
  | "characters"
  | "overlay"
  | "companion"
  | "pet";

/**
 * Page title for the account area: "<page> · Minha conta · tibiarise".
 * Pass `parent: "parties"` for pages nested under Parties, which read
 * "<page> · Parties · tibiarise" instead.
 */
export async function accountTitle(
  page: AccountSection | { text: string; parent?: "parties" },
): Promise<string> {
  const t = await getTranslations("Dashboard.Account");
  if (typeof page === "string") {
    return `${t(page)} · ${t("title")} · tibiarise`;
  }
  const parent = page.parent ? t(page.parent) : t("title");
  return `${page.text} · ${parent} · tibiarise`;
}
