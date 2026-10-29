import { NextResponse } from "next/server";
import { requirePartyMembership } from "@/domains/party-tracking/authenticated-party";
import {
  createDropSchema,
  dropCreateData,
} from "@/domains/party-tracking/party-input";
import { prisma } from "@/lib/db";
import { serializeBigInt } from "@/lib/serialize";

export { createDropSchema };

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

      const drop = await db.partyDrop.create({
        data: dropCreateData(partyId, parsed.data),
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
