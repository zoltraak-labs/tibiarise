import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { isRiselingsEnabled } from "@/domains/pet/flag";
import { getPetState } from "@/domains/pet/pet-state";
import { prisma } from "@/lib/db";
import { accountTitle } from "@/services/account/account-title";
import { PetView } from "@/views/dashboard/pet";

export async function generateMetadata(): Promise<Metadata> {
  return { title: await accountTitle("pet") };
}

export default async function Page() {
  if (!isRiselingsEnabled()) notFound();
  const email = (await auth())?.user?.email;
  if (!email) notFound();
  const [pet, verified, main] = await Promise.all([
    getPetState(prisma, email),
    prisma.character.count({ where: { user: { email }, verified: true } }),
    prisma.character.findFirst({
      where: { user: { email }, verified: true },
      orderBy: { experience: "desc" },
      select: { name: true },
    }),
  ]);
  return (
    <PetView
      pet={pet}
      hasVerified={verified > 0}
      character={main?.name ?? null}
    />
  );
}
