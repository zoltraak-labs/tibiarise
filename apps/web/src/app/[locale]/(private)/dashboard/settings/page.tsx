import type { FrameTier } from "@tibiarise/ui";
import type { Metadata } from "next";
import { getUserSettings, toggleShowProfitOnHome } from "@/app/actions/user";
import { accountTitle } from "@/services/account/account-title";
import { getAccountOverview } from "@/services/account/get-account-overview";
import { type FrameCharacter, SettingsView } from "@/views/dashboard/settings";

export async function generateMetadata(): Promise<Metadata> {
  return { title: await accountTitle("settings") };
}

const TIER_ORDER = [
  "none",
  "novato",
  "cacador",
  "veterano",
  "mestre",
  "lendario",
] as const;

export default async function SettingsPage() {
  const [user, overview] = await Promise.all([
    getUserSettings(),
    getAccountOverview({ withProfit: false }),
  ]);

  if (!user) {
    // Should be handled by redirect if not auth, but just in case
    return null;
  }

  // The frame follows the highest tier earned by any of the user's characters.
  const best = overview.characters.reduce<
    (typeof overview.characters)[number] | null
  >(
    (top, character) =>
      !top || TIER_ORDER.indexOf(character.tier) > TIER_ORDER.indexOf(top.tier)
        ? character
        : top,
    null,
  );
  const frame: FrameCharacter | null = best
    ? {
        name: best.name,
        vocation: best.vocation,
        avatarUrl: best.avatarUrl,
        tier: best.tier,
        chosen: (user.profileFrame as FrameTier | null) ?? null,
      }
    : null;

  return (
    <SettingsView
      initialShowProfitOnHome={user.showProfitOnHome}
      onToggle={toggleShowProfitOnHome}
      frame={frame}
      petSettings={overview.riselings ? { pet: overview.pet } : null}
    />
  );
}
