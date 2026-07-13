import { prisma } from "@/lib/db";
import { probeReadiness, readinessResponse } from "./readiness";

export const dynamic = "force-dynamic";

export async function GET() {
  const result = await probeReadiness({
    query: () => prisma.$queryRaw`SELECT 1`,
  });

  return readinessResponse(result);
}
