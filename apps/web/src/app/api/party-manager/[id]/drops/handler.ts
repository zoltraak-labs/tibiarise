import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePartyMembership } from "@/domains/party-tracking/authenticated-party";
import { prisma } from "@/lib/db";
import { serializeBigInt } from "@/lib/serialize";

const MAX_BIGINT = BigInt("9223372036854775807");

const dropValueSchema = z
  .union([z.string(), z.number().int().nonnegative().safe()])
  .transform(String)
  .pipe(
    z
      .string()
      .regex(/^\d+$/)
      .refine((value) => /^\d+$/.test(value) && BigInt(value) <= MAX_BIGINT),
  );

export const createDropSchema = z.object({
  itemName: z.string().trim().min(1).max(255),
  itemId: z.number().int().positive().optional(),
  quantity: z.number().int().min(1),
  value: dropValueSchema,
  sold: z.boolean().optional().default(false),
  source: z.string().trim().max(255).optional(),
  currency: z.enum(["GOLD", "TIBIA_COIN"]).optional().default("GOLD"),
  droppedAt: z.string().datetime({ offset: true }).optional(),
  characterName: z.string().trim().max(255).optional(),
});

type PartyDropsPostDependencies = {
  db: Pick<typeof prisma, "partyDrop">;
  access: typeof requirePartyMembership;
  logError?: (message: string, error: unknown) => void;
};

function errorResponse(
  status: 400 | 401 | 403 | 404 | 500,
  code: string,
  fields?: Record<string, string[] | undefined>,
) {
  return NextResponse.json(
    { error: { code, ...(fields ? { fields } : {}) } },
    { status },
  );
}

export function createPartyDropsPost({
  db,
  access: getAccess,
  logError = (message, error) => console.error(message, error),
}: PartyDropsPostDependencies) {
  return async function POST(request: Pick<Request, "json">, partyId: string) {
    try {
      const access = await getAccess(partyId);
      if (!access.allowed) {
        const code =
          access.status === 401
            ? "UNAUTHORIZED"
            : access.status === 403
              ? "FORBIDDEN"
              : "USER_NOT_FOUND";
        return errorResponse(access.status, code);
      }

      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return errorResponse(400, "VALIDATION_ERROR");
      }

      const parsed = createDropSchema.safeParse(body);
      if (!parsed.success) {
        return errorResponse(
          400,
          "VALIDATION_ERROR",
          parsed.error.flatten().fieldErrors,
        );
      }

      const data = parsed.data;
      const drop = await db.partyDrop.create({
        data: {
          partyId,
          itemName: data.itemName,
          itemId: data.itemId,
          quantity: data.quantity,
          value: BigInt(data.value),
          sold: data.sold,
          source: data.source || undefined,
          currency: data.currency,
          droppedAt: data.droppedAt ? new Date(data.droppedAt) : new Date(),
          characterName: data.characterName || undefined,
        },
      });

      return NextResponse.json(serializeBigInt(drop), { status: 201 });
    } catch (error) {
      logError("Error creating party drop:", error);
      return errorResponse(500, "INTERNAL_ERROR");
    }
  };
}

export const postPartyDrop = createPartyDropsPost({
  db: prisma,
  access: requirePartyMembership,
});
