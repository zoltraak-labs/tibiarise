import { authorizeValidationSession } from "@/lib/observability-validation";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!(await authorizeValidationSession(request))) {
    return new Response(null, { status: 404 });
  }

  throw new Error("Observability validation: Node.js route failure");
}
