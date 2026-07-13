import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { verifyInviteToken } from "@/lib/jwt";
import { PartyInviteView } from "@/views/dashboard/party-invite";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;

  let partyId: string | null = null;
  try {
    partyId = await verifyInviteToken(code);
  } catch {
    partyId = null;
  }

  const party = await prisma.party.findUnique({
    where: { id: partyId ?? undefined },
    select: {
      id: true,
      name: true,
      description: true,
      members: { select: { id: true } },
      isActive: true,
    },
  });

  if (!party) notFound();

  return <PartyInviteView inviteCode={code} party={party} />;
}
