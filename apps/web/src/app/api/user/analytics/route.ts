import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { analyticsId, buildAnalyticsTraits } from "@/lib/analytics-traits";
import { prisma } from "@/lib/db";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Who the signed-in person is for PostHog: a stable id that is not the
 * email, plus coarse person properties once they have a User row.
 */
export async function GET() {
  const session = await auth();
  const email = session?.user?.email;
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!email || !secret) {
    return NextResponse.json(
      { error: "unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      characters: {
        where: { verified: true },
        select: { world: true, vocation: true, level: true },
      },
      _count: {
        select: {
          overlayConfigs: true,
          companionDevices: { where: { status: "PAIRED" } },
          partyMembership: { where: { party: { isActive: true } } },
        },
      },
    },
  });

  return NextResponse.json(
    {
      id: await analyticsId(email, secret),
      newAccount: session?.newAccount === true,
      traits: user
        ? buildAnalyticsTraits({
            verifiedCharacters: user.characters,
            pairedCompanions: user._count.companionDevices,
            overlays: user._count.overlayConfigs,
            activeParties: user._count.partyMembership,
          })
        : null,
    },
    { headers: NO_STORE },
  );
}

const consentSchema = z.object({ consent: z.boolean() });

/**
 * Copies the browser's analytics-cookie choice to the account, so the server
 * knows whether usage it sees (Companion, overlay, hunts) may go to PostHog.
 * Nothing is created here: an account with no User row yet is skipped and
 * reports again on the next visit.
 */
export async function PATCH(request: Request) {
  const session = await auth();
  const email = session?.user?.email;
  if (!email) {
    return NextResponse.json(
      { error: "unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }
  const parsed = consentSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalidRequest" },
      { status: 400, headers: NO_STORE },
    );
  }
  const { count } = await prisma.user.updateMany({
    where: { email },
    data: { analyticsConsent: parsed.data.consent },
  });
  return NextResponse.json({ saved: count > 0 }, { headers: NO_STORE });
}
