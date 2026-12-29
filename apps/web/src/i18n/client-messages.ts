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
  "Dashboard.Personal",
] as const;

/** Client-side namespaces no account page reads (public pages only). */
export const OMIT_FROM_PRIVATE = [
  "CompanionLanding",
  "StreamersLanding",
  "CharmFinderPage",
  "Charms",
  // Not the whole LootSplitPage: the party split reads its
  // form.result.breakdown table.
  "LootSplitPage.meta",
  "LootSplitPage.seo",
  "LootSplitPage.form.session",
  "LootSplitPage.form.advanced",
  "ExperienceSimulatorPage",
  "CompareCharactersPage",
  "BossCompanionPage",
  "BossRoom",
  "bosses",
  "SupportPage",
  "PublicParty",
  "ToolRating",
] as const;

/**
 * Keeps only the listed message paths ("Dashboard.Account" or a whole
 * namespace). The opposite of omitMessages, for layouts whose client
 * components read a small, known slice of the catalog.
 */
export function pickMessages(
  messages: AbstractIntlMessages,
  paths: readonly string[],
): AbstractIntlMessages {
  const result: AbstractIntlMessages = {};
  for (const path of paths) {
    const keys = path.split(".");
    let source: unknown = messages;
    for (const key of keys) {
      source =
        source && typeof source === "object"
          ? (source as AbstractIntlMessages)[key]
          : undefined;
    }
    if (source === undefined) continue;
    let target = result;
    for (const key of keys.slice(0, -1)) {
      const next = target[key];
      if (!next || typeof next !== "object") target[key] = {};
      target = target[key] as AbstractIntlMessages;
    }
    target[keys[keys.length - 1]] = source as AbstractIntlMessages;
  }
  return result;
}

/**
 * Client-side namespaces the (profile) layout sends: the site chrome (nav,
 * dock, footer, cookie banner, error states) plus what the character pages'
 * client components read. A component that reads a namespace missing here
 * shows the raw key, so add its namespace when it lands on a character page.
 */
export const CHARACTER_CLIENT_MESSAGES = [
  // Chrome
  "TopNav",
  "MobileNav",
  "ToolsPage",
  "Footer",
  "CookieConsent",
  "ErrorStates",
  "General",
  "Partnerships",
  "LoginConsent",
  "Dashboard.Account",
  "TermsOfUse.title",
  "PrivacyPolicy.title",
  // Character pages
  "CharacterPage",
  "AchievementsPage",
  "Badges",
  "CompanionEvents",
  "Dashboard.ProfitManagerPage",
  "RiseCard",
  "RiseCardPage",
  "Riselings",
  "Social",
] as const;
