import { tibiaDataEndpoint } from "@tibiarise/shared";
import { after, type NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { isRiselingsEnabled } from "@/domains/pet/flag";
import { hatchPetOnVerification } from "@/domains/pet/hatch";
import { trackServer } from "@/lib/analytics-server";
import { prisma } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { captureRouteError } from "@/lib/server-errors";
import type { TibiaDataCharacter } from "@/models/tibia-data.model";
import { revalidateCharacterNames } from "@/services/character/character-cache";
import { notifyCharacterIndexing } from "@/services/indexnow/notify-character-indexing";
import { levelExperience } from "@/utils/level-formulae";
import { findCharacterForVerification } from "./find-character";

// TibiaData gets two attempts of 5s below; the rest covers the database work.
export const maxDuration = 30;

const ROUTE_PATH = "/api/verify-character/[id]";

const TIBIA_DATA_API_URL =
  process.env.TIBIA_DATA_API_URL || "https://api.tibiadata.com/v4";

// The /character response as TibiaData sends it: account_information sits
// next to the character, inside the top-level `character` object.
type TibiaDataCharacterResponse = {
  character?: {
    character?: TibiaDataCharacter["character"];
    account_information?: { created?: string } | null;
  };
};

function isAbortError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "TimeoutError" || error.name === "AbortError")
  );
}

function logStep(step: string, startedAt: number, character?: string) {
  console.info(
    `[verify-character] ${step} ${Date.now() - startedAt}ms${
      character ? ` character=${character}` : ""
    }`,
  );
}

function isUniqueConstraintViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "P2002"
  );
}

// GET - Find the signed-in user's open verification by code or character name
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const lookup = id.trim();

  try {
    const session = await auth();
    const email = session?.user?.email;
    if (!email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Scoped to the caller and to open codes: another user's code for the
    // same name is none of their business, and an expired one can't verify.
    const verification = await prisma.verifyCharacter.findFirst({
      where: {
        userId: email,
        expiresAt: { gt: new Date() },
        OR: [
          { verificationCode: lookup },
          { characterName: { equals: lookup, mode: "insensitive" } },
        ],
      },
      orderBy: { createdAt: "desc" },
    });

    if (!verification) {
      return NextResponse.json(
        { error: "Verification not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ code: verification.verificationCode });
  } catch (error) {
    console.error("Error fetching verification:", error);
    return NextResponse.json(
      { error: "Failed to fetch verification" },
      { status: 500 },
    );
  }
}

// PUT - Validate verification code (check character comment)
async function verifyCharacterPut(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const code = id.trim();

  try {
    const session = await auth();
    const email = session?.user?.email;
    if (!email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Each attempt costs a TibiaData request.
    const { allowed } = await rateLimit(`verify-put:${email}`, 10, 60_000);
    if (!allowed) {
      return NextResponse.json({ error: "rateLimited" }, { status: 429 });
    }

    const verification = await prisma.verifyCharacter.findUnique({
      where: { verificationCode: code },
    });

    if (!verification) {
      return NextResponse.json(
        { error: "Verification not found" },
        { status: 404 },
      );
    }

    // VerifyCharacter.userId holds the requester's email.
    if (verification.userId !== email) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (verification.expiresAt.getTime() <= Date.now()) {
      await prisma.verifyCharacter.deleteMany({
        where: { id: verification.id },
      });
      return NextResponse.json({ error: "expired" }, { status: 410 });
    }

    // Fetch character data from TibiaData API
    const requestedName = verification.characterName.trim();
    const tibiaDataUrl = tibiaDataEndpoint.character(
      requestedName,
      TIBIA_DATA_API_URL,
    );
    const tibiaDataStart = Date.now();
    let response: Response;
    try {
      response = await fetch(tibiaDataUrl, {
        signal: AbortSignal.timeout(5000),
      });
      // One retry covers a short gateway failure.
      if (response.status >= 500) {
        logStep(
          `tibiadata ${response.status}, retrying`,
          tibiaDataStart,
          requestedName,
        );
        await response.body?.cancel();
        response = await fetch(tibiaDataUrl, {
          signal: AbortSignal.timeout(5000),
        });
      }
    } catch (error) {
      logStep("tibiadata failed", tibiaDataStart, requestedName);
      if (isAbortError(error)) {
        return NextResponse.json(
          { error: "tibiaDataTimeout" },
          { status: 504 },
        );
      }
      throw error;
    }

    if (response.status === 404) {
      return NextResponse.json(
        { error: "Character not found on TibiaData" },
        { status: 404 },
      );
    }

    if (!response.ok) {
      logStep(`tibiadata ${response.status}`, tibiaDataStart, requestedName);
      const body = await response.text().catch(() => "");
      const error = new Error(
        `TibiaData API returned ${response.status} for ${tibiaDataUrl}: ${body.slice(0, 200)}`,
      );
      captureRouteError(error, request, ROUTE_PATH);
      return NextResponse.json(
        { error: "tibiaDataUnavailable" },
        { status: 502 },
      );
    }

    let data: TibiaDataCharacterResponse;
    try {
      data = await response.json();
    } catch (error) {
      // The timeout signal also covers reading the body.
      if (isAbortError(error)) {
        return NextResponse.json(
          { error: "tibiaDataTimeout" },
          { status: 504 },
        );
      }
      throw error;
    }
    logStep("tibiadata", tibiaDataStart, requestedName);
    const characterData = data.character?.character;

    if (!characterData?.name) {
      return NextResponse.json(
        { error: "Character not found on TibiaData" },
        { status: 404 },
      );
    }

    const comment = characterData.comment || "";
    const commentHasCode = comment.toLowerCase().includes(code.toLowerCase());

    if (!commentHasCode) {
      console.error(`Comment does not contain verification code
        - Character: ${characterData.name}
        - Current comment: ${comment}
        - Verification code: ${code}
      `);
      return NextResponse.json(
        { error: "commentMissingCode" },
        { status: 401 },
      );
    }

    const user = await prisma.user.upsert({
      where: { email },
      create: { email },
      update: {},
      select: { id: true },
    });

    // TibiaData's spelling is canonical; the typed name may differ in case
    // or carry stray spaces.
    const canonicalName = characterData.name;
    // A renamed character the highscores cron has not caught up with yet
    // still sits under an old name. The lookup claims that row instead of
    // starting an empty one.
    const formerNames = characterData.former_names ?? [];
    const lookupStart = Date.now();
    const characterExists = await findCharacterForVerification(prisma, {
      name: canonicalName,
      world: characterData.world,
      formerNames,
    });
    logStep("lookups", lookupStart, canonicalName);

    // Baseline for the ownership cron, which watches for a later sale.
    const ownershipBaseline = {
      lastTradedFlag:
        // TibiaData omits `traded` when false; absence is a real baseline.
        characterData.traded === true,
      verificationAccountCreated:
        data.character?.account_information?.created?.trim() || null,
      ownershipCheckedAt: new Date(),
      lapsedOwnerId: null,
    };

    let hatched = false;
    const transactionStart = Date.now();
    try {
      const updatedCharacter = await prisma.$transaction(async (tx) => {
        let character: { name: string } | null = null;
        if (characterExists) {
          // Someone else owned it before: a Char Bazaar sale, usually. Their
          // photos, parties and profit history stay until this owner clears
          // them from the dashboard.
          const priorOwner =
            characterExists.userId ?? characterExists.lapsedOwnerId;
          const previousOwnerId =
            priorOwner && priorOwner !== user.id
              ? priorOwner
              : priorOwner === user.id
                ? null
                : characterExists.previousOwnerId;
          const renamed = characterExists.name !== canonicalName;
          // Experience, level and world belong to the highscores cron;
          // verification only claims ownership (and follows a rename).
          character = await tx.character.update({
            where: { id: characterExists.id },
            data: {
              verified: true,
              verifiedAt: new Date(),
              userId: user.id,
              vocation: characterData.vocation,
              previousOwnerId,
              ...ownershipBaseline,
              ...(renamed
                ? {
                    name: canonicalName,
                    formerNames: [
                      ...new Set([
                        ...characterExists.formerNames,
                        ...formerNames,
                      ]),
                    ],
                  }
                : {}),
            },
            select: { name: true },
          });
        } else {
          await tx.character.create({
            data: {
              name: canonicalName,
              world: characterData.world,
              level: characterData.level,
              vocation: characterData.vocation,
              // TibiaData's character endpoint has no experience; the
              // level minimum stands in until the highscores cron records
              // the real value.
              experience: BigInt(levelExperience(characterData.level)),
              verified: true,
              verifiedAt: new Date(),
              userId: user.id,
              ...ownershipBaseline,
            },
          });
        }

        await tx.verifyCharacter.deleteMany({
          where: { id: verification.id },
        });
        // The verified character is what hatches the account's egg.
        if (isRiselingsEnabled()) {
          hatched = (await hatchPetOnVerification(tx, user.id)).hatched;
        }
        return character;
      });

      logStep("transaction", transactionStart, canonicalName);

      if (characterExists && updatedCharacter) {
        const historyEligible = characterExists._count.dailyExperience > 1;
        after(() =>
          notifyCharacterIndexing({
            previous: {
              eligible: Boolean(characterExists.verified) && historyEligible,
              name: characterExists.name,
            },
            current: {
              eligible: historyEligible,
              name: updatedCharacter.name,
            },
            relevantContentChanged: true,
          }),
        );
      }
    } catch (error) {
      // Another request created the same character between our lookup and
      // the insert. Nothing was written; the user can simply retry.
      if (isUniqueConstraintViolation(error)) {
        return NextResponse.json({ error: "conflict" }, { status: 409 });
      }
      throw error;
    }

    // The verification is committed. A stale profile page must not turn it
    // into a failure for the user.
    try {
      revalidateCharacterNames([canonicalName, ...formerNames]);
    } catch (error) {
      console.error("Error revalidating verified character:", error);
      captureRouteError(error, request, ROUTE_PATH);
    }

    return NextResponse.json({
      message: "Verification code accepted. Character verified.",
      hatched,
    });
  } catch (error) {
    console.error("Error validating verification:", error);
    captureRouteError(error, request, ROUTE_PATH);
    return NextResponse.json(
      { error: "Failed to validate verification" },
      { status: 500 },
    );
  }
}

// DELETE - Remove verification
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const verification = await prisma.verifyCharacter.findUnique({
      where: { id },
    });

    if (!verification) {
      return NextResponse.json(
        { error: "Verification not found" },
        { status: 404 },
      );
    }

    if (verification.userId !== session.user.email) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.verifyCharacter.delete({
      where: {
        id,
      },
    });

    return NextResponse.json({ message: "Verification deleted" });
  } catch (error) {
    console.error("Error deleting verification:", error);
    return NextResponse.json(
      { error: "Failed to delete verification" },
      { status: 500 },
    );
  }
}

/** Failure reasons sent to analytics: a fixed list, never free text. */
const FAILURE_REASONS: Record<string, string> = {
  "Verification not found": "code_not_found",
  Forbidden: "not_owner",
  expired: "code_expired",
  "Character not found on TibiaData": "character_not_found",
  commentMissingCode: "comment_missing_code",
  tibiaDataTimeout: "tibiadata_timeout",
  tibiaDataUnavailable: "tibiadata_unavailable",
  rateLimited: "rate_limited",
};

/** Confirms the code and, when it fails, tells analytics why. */
export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const response = await verifyCharacterPut(request, context);
  if (response.status >= 400 && response.status !== 401) {
    try {
      const body = (await response.clone().json()) as { error?: unknown };
      const reason =
        typeof body.error === "string" ? FAILURE_REASONS[body.error] : null;
      const email = (await auth())?.user?.email;
      if (email) {
        trackServer({ email }, "verification_failed", {
          surface: "dashboard",
          reason: reason ?? "other",
        });
      }
    } catch {
      // Analytics only: the answer to the person is already decided.
    }
  }
  return response;
}
