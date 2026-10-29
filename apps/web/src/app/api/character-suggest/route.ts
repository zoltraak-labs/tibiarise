import { type NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getClientIp, rateLimitLocal } from "@/lib/rate-limit";

const MAX_SUGGESTIONS = 3;
/** How many prefix/substring matches are ranked by edit distance. */
const CANDIDATE_POOL = 200;

/** Classic Levenshtein distance, case-insensitive. */
function editDistance(left: string, right: string): number {
  const a = left.toLowerCase();
  const b = right.toLowerCase();
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[b.length];
}

/**
 * "Did you mean": tracked characters with a similar name. Candidates share the
 * first two letters or contain the searched text; they are ranked by edit
 * distance so typos further in the name still match.
 * Public data only (name, vocation, level, world).
 */
export async function GET(request: NextRequest) {
  const { allowed } = rateLimitLocal(`suggest:${getClientIp(request)}`, 30);
  if (!allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const name = request.nextUrl.searchParams.get("name")?.trim() ?? "";
  if (name.length < 2 || name.length > 40) {
    return NextResponse.json([]);
  }

  const prefix = name.slice(0, 2);
  const candidates = await prisma.character.findMany({
    where: {
      OR: [
        { name: { startsWith: prefix, mode: "insensitive" } },
        { name: { contains: name, mode: "insensitive" } },
      ],
      NOT: { name: { equals: name, mode: "insensitive" } },
    },
    select: { name: true, vocation: true, level: true, world: true },
    orderBy: { level: "desc" },
    take: CANDIDATE_POOL,
  });

  const lowered = name.toLowerCase();
  const maxDistance = Math.max(2, Math.ceil(name.length / 3));
  const characters = candidates
    .map((character) => ({
      character,
      distance: character.name.toLowerCase().includes(lowered)
        ? 0
        : editDistance(name, character.name),
    }))
    .filter((entry) => entry.distance <= maxDistance)
    .sort(
      (left, right) =>
        left.distance - right.distance ||
        right.character.level - left.character.level,
    )
    .slice(0, MAX_SUGGESTIONS)
    .map((entry) => entry.character);

  return NextResponse.json(characters);
}
