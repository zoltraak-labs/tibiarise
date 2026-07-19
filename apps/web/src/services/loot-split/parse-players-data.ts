export type PlayerData = {
  name: string;
  loot: number;
  supplies: number;
  balance: number;
  damage: number;
  healing: number;
  enabled: boolean;
};

export type SessionData = {
  dateFrom: string;
  dateTo: string;
  duration: string;
  lootType: string;
  totalLoot: number;
  totalSupplies: number;
  totalBalance: number;
  players: PlayerData[];
};

const playerFields = [
  "Loot",
  "Supplies",
  "Balance",
  "Damage",
  "Healing",
] as const;

function parsePlayerValue(line: string, field: (typeof playerFields)[number]) {
  const match = line.match(new RegExp(`^${field}: (-?[\\d,]+)$`));
  if (!match?.[1]) return null;

  const value = Number(match[1].replace(/,/g, ""));
  return Number.isSafeInteger(value) ? value : null;
}

export function parseSessionData(input: string): SessionData | string {
  const lines = input
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");

  const isValid = lines.length >= 6 && lines[0].startsWith("Session data");
  if (!isValid) return "Invalid session data";

  const dateMatch = lines[0].match(/From (.*) to (.*)/);
  const durationMatch = lines[1].match(/Session: (.*)/);
  const lootTypeMatch = lines[2].match(/Loot Type: (.*)/);
  const lootMatch = lines[3].match(/Loot: ([\d,]+)/);
  const suppliesMatch = lines[4].match(/Supplies: ([\d,]+)/);
  const balanceMatch = lines[5].match(/Balance: ([\d,-]+)/);

  const players: PlayerData[] = [];
  for (let i = 6; i < lines.length; i++) {
    const nameMatch = lines[i].match(/^(.*?)(?: \(Leader\))?$/);
    if (!nameMatch?.[1]) return "Invalid session data";

    const playerLines = lines.slice(i + 1, i + 1 + playerFields.length);
    if (playerLines.length !== playerFields.length) {
      return "Invalid session data";
    }

    const values = playerFields.map((field, index) =>
      parsePlayerValue(playerLines[index], field),
    );
    if (values.some((value) => value === null)) {
      return "Invalid session data";
    }

    const [loot, supplies, balance, damage, healing] = values as number[];
    players.push({
      name: nameMatch[1],
      loot,
      supplies,
      balance,
      damage,
      healing,
      enabled: true,
    });
    i += playerFields.length;
  }

  return {
    dateFrom: dateMatch ? dateMatch[1] : "",
    dateTo: dateMatch ? dateMatch[2] : "",
    duration: durationMatch ? durationMatch[1] : "",
    lootType: lootTypeMatch ? lootTypeMatch[1] : "",
    totalLoot: lootMatch ? parseInt(lootMatch[1].replace(/,/g, ""), 10) : 0,
    totalSupplies: suppliesMatch
      ? parseInt(suppliesMatch[1].replace(/,/g, ""), 10)
      : 0,
    totalBalance: balanceMatch
      ? parseInt(balanceMatch[1].replace(/,/g, ""), 10)
      : 0,
    players,
  };
}
