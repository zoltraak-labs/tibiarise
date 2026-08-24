export const PUBLIC_NAVIGATION = [
  { id: "home", href: "/" },
  { id: "world", href: "/world" },
  { id: "tools", href: "/tools" },
  { id: "support", href: "/support" },
] as const;

export type PublicNavigationId = (typeof PUBLIC_NAVIGATION)[number]["id"];

export const PUBLIC_TOOLS = [
  { id: "charmFinder", href: "/tools/charm-finder", isNew: true },
  { id: "lootSplit", href: "/tools/loot-split", isNew: false },
  {
    id: "compareCharacters",
    href: "/tools/compare-characters",
    isNew: false,
  },
  {
    id: "experienceSimulator",
    href: "/tools/experience-simulator",
    isNew: false,
  },
  { id: "bossCompanion", href: "/tools/boss-companion", isNew: true },
] as const;

export type PublicToolId = (typeof PUBLIC_TOOLS)[number]["id"];
