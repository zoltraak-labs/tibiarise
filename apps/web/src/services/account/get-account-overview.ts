import { auth } from "@/auth";
import {
  type OnboardingState,
  toOnboardingProgress,
} from "@/domains/onboarding/onboarding";
import { isRiselingsEnabled } from "@/domains/pet/flag";
import { getPetState, type PetState } from "@/domains/pet/pet-state";
import { prisma } from "@/lib/db";
import { getCharacterProfile } from "@/services/character/get-character-profile";
import { buildOverlayPayload } from "@/services/overlay/overlay-data";
import { getCharacterUnifiedProfit } from "@/services/profit/get-unified-profit";
import {
  type BadgeId,
  type BadgeTier,
  calculateBadges,
  frameTierOf,
  sortByTier,
} from "@/utils/calculate-badges";

const SHOWCASE_SIZE = 3;

export interface OverviewCharacter {
  id: string;
  name: string;
  world: string;
  vocation: string | null;
  level: number;
  streak: number;
  avatarUrl: string | null;
  /** Profile frame: the tier held in at least three achievements. */
  tier: BadgeTier;
  /** XP gained on the latest snapshot day, null when there is no history. */
  lastDayXp: number | null;
  /** Next level and the days left at the 30-day average (null if unknown). */
  goal: { level: number; days: number | null } | null;
  showcase: { id: BadgeId; tier: BadgeTier }[];
  /** An earlier owner's photos, parties or profit are still on it. */
  hasPreviousOwnerData: boolean;
}

export interface OverviewParty {
  id: string;
  name: string;
  memberCount: number;
  /** Sum of the balance of every hunt session, in gold. */
  netBalance: number;
}

export interface AccountOverview {
  characters: OverviewCharacter[];
  /** Solo, party and sold drops of every character of the account. */
  profit: { hunts: number; totalNet: number };
  parties: OverviewParty[];
  onboarding: OnboardingState;
  /** Riselings are on (RISELINGS_ENABLED). */
  riselings: boolean;
  /** The account's pet, null without one or with the feature off. */
  pet: PetState | null;
}

const EMPTY_OVERVIEW: Omit<AccountOverview, "riselings"> = {
  pet: null,
  characters: [],
  profit: { hunts: 0, totalNet: 0 },
  parties: [],
  // No User row yet: a brand-new account, so the guide starts from zero.
  onboarding: {
    started: false,
    dismissed: false,
    progress: toOnboardingProgress({
      verifiedCharacters: 0,
      pairedDevices: 0,
      overlayConfigs: 0,
      activeParties: 0,
      profitEntries: 0,
    }),
  },
};

/**
 * Everything the "Minha conta" overview shows, for the signed-in user.
 * Character numbers come from the same cached profile the public page uses.
 */
export async function getAccountOverview(
  options: { withProfit?: boolean } = {},
): Promise<AccountOverview> {
  const riselings = isRiselingsEnabled();
  const overview = await loadOverview(riselings, options.withProfit ?? true);
  return { ...overview, riselings };
}

async function loadOverview(
  riselings: boolean,
  withProfit: boolean,
): Promise<Omit<AccountOverview, "riselings">> {
  const session = await auth();
  if (!session?.user?.email) return EMPTY_OVERVIEW;
  const email = session.user.email;

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: {
      id: true,
      onboardingStartedAt: true,
      onboardingDismissedAt: true,
    },
  });
  if (!user) return EMPTY_OVERVIEW;

  const [characters, soloEntries, parties, pairedDevices, overlayConfigs] =
    await Promise.all([
      prisma.character.findMany({
        where: { userId: user.id },
        orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
      }),
      prisma.profitEntry.count({
        where: { character: { userId: user.id } },
      }),
      prisma.party.findMany({
        where: { isActive: true, members: { some: { userId: user.id } } },
        select: { id: true, name: true, _count: { select: { members: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.companionDevice.count({
        where: { userId: user.id, status: "PAIRED" },
      }),
      prisma.overlayConfig.count({ where: { userId: user.id } }),
    ]);

  const balances = parties.length
    ? await prisma.huntSession.groupBy({
        by: ["partyId"],
        where: { partyId: { in: parties.map((party) => party.id) } },
        _sum: { balance: true },
      })
    : [];
  const balanceByParty = new Map(
    balances.map((row) => [row.partyId, Number(row._sum.balance ?? 0)]),
  );

  const overviewCharacters = await Promise.all(
    characters.map(async (character): Promise<OverviewCharacter> => {
      const base = {
        id: character.id,
        name: character.name,
        world: character.world,
        vocation: character.vocation,
        level: character.level,
        streak: character.streak,
        avatarUrl: null,
        tier: "none" as BadgeTier,
        lastDayXp: null,
        goal: null,
        showcase: [],
        hasPreviousOwnerData: character.previousOwnerId !== null,
      };

      const profile = await getCharacterProfile(character.name).catch(
        () => null,
      );
      if (!profile) return base;

      const all = calculateBadges(profile);
      const earned = sortByTier(all).filter((badge) => badge.tier !== "none");
      // The owner's pinned achievements come first, the best ones fill the rest.
      const pinned = (profile.achievements?.featured ?? [])
        .map((id) => earned.find((badge) => badge.id === id))
        .filter((badge): badge is NonNullable<typeof badge> => Boolean(badge));
      const badges = [
        ...pinned,
        ...earned.filter((badge) => !pinned.includes(badge)),
      ];
      const overlay = buildOverlayPayload(profile);

      return {
        ...base,
        level: profile.character.level,
        streak: profile.character.streak,
        avatarUrl: profile.character.images?.avatarUrl ?? null,
        tier: frameTierOf(all),
        lastDayXp: overlay.lastDayXp,
        goal: profile.experienceTable.length > 0 ? overlay.goal : null,
        showcase: badges
          .slice(0, SHOWCASE_SIZE)
          .map((badge) => ({ id: badge.id, tier: badge.tier })),
      };
    }),
  );

  // The Profit Manager's own numbers, one character at a time, so both pages
  // agree on what counts as profit.
  const profits = withProfit
    ? await Promise.all(
        characters.map((character) =>
          getCharacterUnifiedProfit({
            characterId: character.id,
            isViewerOwner: true,
          }),
        ),
      )
    : [];

  const pet = riselings ? await getPetState(prisma, email) : null;

  return {
    pet,
    characters: overviewCharacters,
    profit: {
      hunts: profits.reduce((sum, p) => sum + (p?.summary.totalHunts ?? 0), 0),
      totalNet: profits.reduce(
        (sum, p) => sum + (p?.summary.totalNetProfit ?? 0),
        0,
      ),
    },
    parties: parties.map((party) => ({
      id: party.id,
      name: party.name,
      memberCount: party._count.members,
      netBalance: balanceByParty.get(party.id) ?? 0,
    })),
    onboarding: {
      started: user.onboardingStartedAt !== null,
      dismissed: user.onboardingDismissedAt !== null,
      progress: toOnboardingProgress({
        verifiedCharacters: characters.filter((character) => character.verified)
          .length,
        pairedDevices,
        overlayConfigs,
        activeParties: parties.length,
        profitEntries: soloEntries,
      }),
    },
  };
}

/** Where the onboarding guide stands, without building the whole overview. */
export async function getOnboardingState(
  userId: string,
): Promise<OnboardingState> {
  const [
    user,
    verifiedCharacters,
    pairedDevices,
    overlayConfigs,
    parties,
    hunts,
  ] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { onboardingStartedAt: true, onboardingDismissedAt: true },
    }),
    prisma.character.count({ where: { userId, verified: true } }),
    prisma.companionDevice.count({ where: { userId, status: "PAIRED" } }),
    prisma.overlayConfig.count({ where: { userId } }),
    prisma.party.count({
      where: { isActive: true, members: { some: { userId } } },
    }),
    prisma.profitEntry.count({ where: { character: { userId } } }),
  ]);
  return {
    started: user.onboardingStartedAt !== null,
    dismissed: user.onboardingDismissedAt !== null,
    progress: toOnboardingProgress({
      verifiedCharacters,
      pairedDevices,
      overlayConfigs,
      activeParties: parties,
      profitEntries: hunts,
    }),
  };
}
