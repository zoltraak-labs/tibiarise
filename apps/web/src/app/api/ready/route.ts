import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = Date.now();

  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise((_, reject) =>
        setTimeout(
          () => reject(new Error("Database readiness timeout")),
          2_000,
        ),
      ),
    ]);

    return NextResponse.json({
      status: "ready",
      database: "ok",
      latencyMs: Date.now() - startedAt,
    });
  } catch {
    return NextResponse.json(
      { status: "not_ready", database: "unavailable" },
      { status: 503 },
    );
  }
}
