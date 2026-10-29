import { type NextRequest, NextResponse } from "next/server";
import { getAdminEmail } from "@/lib/admin";
import { listModerationQueue } from "@/services/character-images/moderation";
import { runModerationAction } from "@/services/character-images/moderation-action";

/** Moderation queue: reported or hidden images. Admins only (ADMIN_EMAILS). */
export async function GET() {
  if (!(await getAdminEmail())) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }
  return NextResponse.json({ images: await listModerationQueue() });
}

/** Body: { id, action: "hide" | "restore" | "delete" }. */
export async function POST(request: NextRequest) {
  const admin = await getAdminEmail();
  if (!admin) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  const body = (await request.json().catch(() => null)) as {
    id?: unknown;
    action?: unknown;
  } | null;
  const id = typeof body?.id === "string" ? body.id : "";
  const action = typeof body?.action === "string" ? body.action : "";
  if (!id) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  const result = await runModerationAction(id, action);
  console.info(
    JSON.stringify({ event: "image_moderation", admin, id, action, result }),
  );
  if (result === "ok") return NextResponse.json({ ok: true });
  const status =
    result === "notFound" ? 404 : result === "invalidAction" ? 400 : 409;
  return NextResponse.json({ error: result }, { status });
}
