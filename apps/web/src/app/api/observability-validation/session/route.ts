import { NextResponse } from "next/server";
import {
  authorizeValidationBootstrap,
  createValidationSession,
  OBSERVABILITY_VALIDATION_COOKIE,
} from "@/lib/observability-validation";

export const dynamic = "force-dynamic";

const notFound = () => new NextResponse(null, { status: 404 });

export async function POST(request: Request) {
  if (!(await authorizeValidationBootstrap(request))) return notFound();

  const response = new NextResponse(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
  response.cookies.set({
    name: OBSERVABILITY_VALIDATION_COOKIE,
    value: await createValidationSession(
      process.env.OBSERVABILITY_VALIDATION_TOKEN ?? "",
    ),
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    path: "/",
    maxAge: 15 * 60,
  });
  return response;
}
