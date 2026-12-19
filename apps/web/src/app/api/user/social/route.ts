import { NextResponse } from "next/server";
import { socialSettingsSchema } from "@/app/schemas/social";
import { auth } from "@/auth";
import {
  getSocialSettings,
  saveSocialSettings,
} from "@/services/social/settings";

export async function GET() {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const settings = await getSocialSettings(session.user.email);
  if (!settings) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }
  return NextResponse.json(settings, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

/** Saves the "Perfil social" page in one go. */
export async function PUT(request: Request) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const parsed = socialSettingsSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    const fields = parsed.error.issues
      .filter((issue) => issue.path[0] === "links")
      .map((issue) => String(issue.path[1]));
    return NextResponse.json({ error: "invalid", fields }, { status: 400 });
  }
  const result = await saveSocialSettings(session.user.email, {
    ...parsed.data,
    links: Object.fromEntries(
      Object.entries(parsed.data.links).filter(([, v]) => v),
    ),
  });
  if (result !== "ok") {
    return NextResponse.json(
      { error: result },
      { status: result === "unknown_user" ? 404 : 403 },
    );
  }
  return NextResponse.json({ ok: true });
}
