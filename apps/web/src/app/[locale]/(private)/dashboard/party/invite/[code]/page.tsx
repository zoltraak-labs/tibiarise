import { prisma } from "@/lib/db";
import { verifyInviteToken } from "@/lib/jwt";
import { PartyInviteView } from "@/views/dashboard/party-invite";

interface InvitePageProps {
  params: {
    code: string;
  };
}

export default async function InvitePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  console.log("InvitePage params code:", code); // DEBUG

  let partyId: string | null = null;
  try {
    partyId = await verifyInviteToken(code);
    console.log("InvitePage verifyInviteToken result:", partyId); // DEBUG
  } catch (err) {
    console.error("InvitePage verifyInviteToken error:", err); // DEBUG
  }

  const party = await prisma.party.findUnique({
    where: { id: partyId },
    select: {
      id: true,
      name: true,
      description: true,
      members: { select: { id: true } },
      isActive: true,
    },
  });

  return <PartyInviteView inviteCode={code} party={party} />;
}
