function fixturesEnabled(): boolean {
  return process.env.SEO_CONTRACT_FIXTURES === "1";
}

export const SEO_CONTRACT_CHARACTER_SLUG = "seo-contract-knight";
export const SEO_CONTRACT_CHARACTER_NAME = "SEO Contract Knight";
export const SEO_CONTRACT_UNVERIFIED_SLUG = "seo-contract-unverified";
export const SEO_CONTRACT_THIN_SLUG = "seo-contract-thin";
export const SEO_CONTRACT_PARTY_SLUG = "seo-contract-public-party";
export const SEO_CONTRACT_THIN_PARTY_SLUG = "seo-contract-thin-party";
export const SEO_CONTRACT_PRIVATE_PARTY_SLUG = "seo-contract-private-party";
export const SEO_CONTRACT_PARTY_PRIVATE_EMAIL = "owner-private@example.test";
export const SEO_CONTRACT_ROOM_CODE = "seo-contract-room";
export const SEO_CONTRACT_WORLD = "SEO-Contract";
export const SEO_CONTRACT_EMPTY_WORLD = "SEO-Empty";

export function getSeoContractCharacter(name: string) {
  const normalized = name.toLocaleLowerCase("en");
  if (
    !fixturesEnabled() ||
    (!normalized.startsWith("seo contract") &&
      !normalized.startsWith("seo-contract-"))
  ) {
    return undefined;
  }

  const validAliases = [
    SEO_CONTRACT_CHARACTER_SLUG,
    SEO_CONTRACT_CHARACTER_NAME.toLocaleLowerCase("en"),
  ];

  if (
    [SEO_CONTRACT_UNVERIFIED_SLUG, "seo contract unverified"].includes(
      normalized,
    )
  ) {
    return {
      name: "SEO Contract Unverified",
      level: 88,
      vocation: "Druid",
      world: "Secura",
      verified: false,
    };
  }

  if ([SEO_CONTRACT_THIN_SLUG, "seo contract thin"].includes(normalized)) {
    return {
      name: "SEO Contract Thin",
      level: 42,
      vocation: "Paladin",
      world: "Gladera",
      verified: true,
    };
  }

  if (!validAliases.includes(normalized)) return null;

  return {
    name: SEO_CONTRACT_CHARACTER_NAME,
    level: 321,
    vocation: "Elite Knight",
    world: "Antica",
    verified: true,
  };
}

export function getSeoContractCharacterProfile(name: string) {
  const character = getSeoContractCharacter(name);
  if (character === undefined || character === null) return character;

  const isThin = character.name === "SEO Contract Thin";
  const experienceTable = isThin
    ? []
    : [
        {
          date: "2026-01-03",
          dateKey: "2026-01-03",
          day: "2026-01-02",
          spanDays: 1,
          provisional: false,
          experience: 1_250_000,
          totalExperience: 9_876_543_210,
          level: character.level,
        },
        {
          date: "2026-01-02",
          dateKey: "2026-01-02",
          day: "2026-01-01",
          spanDays: 1,
          provisional: false,
          experience: 750_000,
          totalExperience: 9_875_293_210,
          level: character.level,
        },
      ];

  return {
    character: {
      name: character.name,
      level: character.level,
      world: character.world,
      vocation: character.vocation ?? "",
      sex: "Male",
      streak: experienceTable.length,
      isVerified: character.verified,
      verifiedAt: character.verified ? "2026-01-01T00:00:00.000Z" : null,
      guild: { name: "", rank: "" },
    },
    experienceTable,
    bestDayEver: experienceTable.length
      ? { xp: 1_250_000, date: "2026-01-02" }
      : null,
    pagination: {
      page: 1,
      pageSize: 30,
      total: experienceTable.length,
      hasMore: false,
    },
    // The "Unverified" fixture stands for a character with too little history.
    indexEligible:
      experienceTable.length > 0 &&
      character.name !== "SEO Contract Unverified",
  };
}

export function getSeoContractWorldRanking(world: string, period: string) {
  if (!fixturesEnabled() || !world.startsWith("SEO-")) return undefined;
  if (world === SEO_CONTRACT_EMPTY_WORLD) {
    return {
      world,
      period: {
        type: period,
        startDate: "2026-01-02T08:00:00.000Z",
        endDate: "2026-01-03T08:00:00.000Z",
      },
      topGainers: [],
      updatedAt: null,
    };
  }
  if (world !== SEO_CONTRACT_WORLD) return null;

  return {
    world,
    period: {
      type: period,
      startDate: "2026-01-02T08:00:00.000Z",
      endDate: "2026-01-03T08:00:00.000Z",
    },
    topGainers: [
      {
        characterId: "seo-contract-character-id",
        characterName: SEO_CONTRACT_CHARACTER_NAME,
        level: 321,
        world,
        vocation: "Elite Knight",
        experienceGained: 2_000_000,
        experiencePerHour: 83_333,
        percentageGain: 0,
      },
      {
        characterId: "seo-contract-runner-up-id",
        characterName: "SEO Contract Druid",
        level: 280,
        world,
        vocation: "Elder Druid",
        experienceGained: 1_500_000,
        experiencePerHour: 62_500,
        percentageGain: 0,
      },
    ],
    updatedAt: "2026-01-03T08:05:00.000Z",
  };
}

export function getSeoContractBossRoom(inviteCode: string) {
  if (!fixturesEnabled() || !inviteCode.startsWith("seo-contract-")) {
    return undefined;
  }

  if (inviteCode !== SEO_CONTRACT_ROOM_CODE) return null;

  const createdAt = new Date("2026-01-02T03:04:05.000Z");

  return {
    id: "seo-contract-room-id",
    inviteCode,
    bossId: "morshabaal",
    bossName: "Morshabaal Contract Fixture",
    status: "IDLE" as const,
    hostToken: "isolated-test-token",
    startedAt: null,
    pausedAt: null,
    elapsedMs: 0,
    version: 0,
    createdAt,
    updatedAt: createdAt,
    mechanics: [
      {
        id: "seo-contract-mechanic-id",
        roomId: "seo-contract-room-id",
        name: "Energy wave",
        intervalSeconds: 30,
        voiceAlert: "Energy wave",
        preAlertSeconds: 5,
        createdAt,
      },
    ],
  };
}

export function getSeoContractPublicParty(slug: string) {
  if (!fixturesEnabled() || !slug.startsWith("seo-contract-")) {
    return undefined;
  }

  if (slug === SEO_CONTRACT_PRIVATE_PARTY_SLUG) return null;
  if (
    slug !== SEO_CONTRACT_PARTY_SLUG &&
    slug !== SEO_CONTRACT_THIN_PARTY_SLUG
  ) {
    return null;
  }

  const isThin = slug === SEO_CONTRACT_THIN_PARTY_SLUG;
  const createdAt = new Date("2026-01-01T12:00:00.000Z");

  return {
    name: isThin ? "SEO Thin Party" : "SEO Contract Party",
    description: isThin
      ? "Short party."
      : "A public Tibia party tracking coordinated hunts and member progress with TibiaRise.",
    slug,
    createdAt,
    privateOwnerEmail: SEO_CONTRACT_PARTY_PRIVATE_EMAIL,
    members: [
      {
        isLeader: true,
        privateUserEmail: SEO_CONTRACT_PARTY_PRIVATE_EMAIL,
        character: {
          name: SEO_CONTRACT_CHARACTER_NAME,
          world: "Antica",
          level: 321,
          vocation: "Elite Knight",
          dailyExperience: [
            { date: "2026-01-01", value: 9_000_000_000, level: 320 },
            { date: "2026-01-02", value: 9_002_000_000, level: 321 },
          ],
        },
      },
      ...(!isThin
        ? [
            {
              isLeader: false,
              privateUserEmail: "member-private@example.test",
              character: {
                name: "SEO Contract Druid",
                world: "Antica",
                level: 280,
                vocation: "Elder Druid",
                dailyExperience: [
                  { date: "2026-01-01", value: 7_000_000_000, level: 279 },
                  { date: "2026-01-02", value: 7_001_500_000, level: 280 },
                ],
              },
            },
          ]
        : []),
    ],
    recentSessions: [
      {
        huntName: "Rotten Blood",
        huntDate: createdAt,
        duration: 120,
        loot: 4_000_000,
        supplies: 1_000_000,
        balance: 3_000_000,
      },
    ],
    recentDrops: [
      {
        itemName: "Bag You Desire",
        itemId: 43895,
        quantity: 1,
        value: 50_000_000,
        source: "Magma Bubble",
        droppedAt: createdAt,
        currency: "GOLD" as const,
      },
    ],
  };
}
