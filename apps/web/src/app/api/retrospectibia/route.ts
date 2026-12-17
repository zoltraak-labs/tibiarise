import { type NextRequest, NextResponse } from "next/server";
import { retrospectibiaNameSchema } from "@/app/schemas/retrospectibia";
import { getSessionUserId } from "@/lib/session-user";
import { loadKnownNames } from "@/services/retrospectibia/known-names";
import { loadRetrospective } from "@/services/retrospectibia/load-retrospective";
import { loadWorldYear } from "@/services/retrospectibia/world-year";

export const dynamic = "force-dynamic";

const PRIVATE = { "Cache-Control": "private, no-store" };

/**
 * One character's 2026 retrospective. The payload is viewer-specific: profit
 * and private hunts are omitted unless this session may see them, so the
 * response must not be cached on a shared URL.
 */
export async function GET(request: NextRequest) {
  const parsed = retrospectibiaNameSchema.safeParse({
    name: request.nextUrl.searchParams.get("name") ?? "",
  });
  if (!parsed.success) {
    return NextResponse.json(
      { status: "invalid_name" },
      { status: 400, headers: PRIVATE },
    );
  }

  try {
    const viewerUserId = await getSessionUserId();
    const result = await loadRetrospective(parsed.data.name, {
      viewerUserId,
      worldYear: loadWorldYear,
      knownNames: loadKnownNames,
    });
    return NextResponse.json(result, {
      status: result.status === "not_found" ? 404 : 200,
      headers: PRIVATE,
    });
  } catch (error) {
    console.error("Failed to build Retrospectibia", error);
    return NextResponse.json(
      { status: "error" },
      { status: 500, headers: PRIVATE },
    );
  }
}
