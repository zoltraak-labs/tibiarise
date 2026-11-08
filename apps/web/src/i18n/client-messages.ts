import type { AbstractIntlMessages } from "next-intl";

/**
 * Removes dotted message paths ("Dashboard.SettingsPage") from a catalog.
 * Layouts use it to keep namespaces that none of their client components
 * read out of the payload sent to NextIntlClientProvider. Server components
 * still read the full catalog through getTranslations.
 */
export function omitMessages(
  messages: AbstractIntlMessages,
  paths: readonly string[],
): AbstractIntlMessages {
  const result: AbstractIntlMessages = { ...messages };
  for (const path of paths) {
    const keys = path.split(".");
    let source: AbstractIntlMessages = messages;
    let target: AbstractIntlMessages | null = result;
    for (const key of keys.slice(0, -1)) {
      const next: unknown = source[key];
      if (!target || !next || typeof next !== "object") {
        target = null;
        break;
      }
      const copy = { ...(next as AbstractIntlMessages) };
      target[key] = copy;
      target = copy;
      source = next as AbstractIntlMessages;
    }
    if (target) delete target[keys[keys.length - 1]];
  }
  return result;
}

/** Client-side namespaces no public page reads (account area only). */
export const OMIT_FROM_PUBLIC = [
  "Dashboard.SettingsPage",
  "Dashboard.Companion",
  "Dashboard.Home",
] as const;

/** Client-side namespaces no account page reads (public pages only). */
export const OMIT_FROM_PRIVATE = [
  "CompanionLanding",
  "StreamersLanding",
  "CharmFinderPage",
  "Charms",
  "LootSplitPage",
  "ExperienceSimulatorPage",
  "CompareCharactersPage",
  "BossCompanionPage",
  "BossRoom",
  "bosses",
  "SupportPage",
  "PublicParty",
  "ToolRating",
] as const;
