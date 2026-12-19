import type { Metadata } from "next";
import { auth } from "@/auth";
import { isRiselingsEnabled } from "@/domains/pet/flag";
import { prisma } from "@/lib/db";
import { accountTitle } from "@/services/account/account-title";
import { CharactersView } from "@/views/dashboard/characters";

export async function generateMetadata(): Promise<Metadata> {
  return { title: await accountTitle("characters") };
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ verify?: string; name?: string }>;
}) {
  // The onboarding guide links here with ?verify=1 to open the dialog.
  // The not-found screen links with ?name= so the existing name field is filled.
  const { verify, name } = await searchParams;
  const initialName = name?.trim().slice(0, 40) || undefined;
  // The unhatched egg sits beside the verification steps and hatches on success.
  const email = isRiselingsEnabled() ? (await auth())?.user?.email : null;
  const pet = email
    ? await prisma.pet.findFirst({
        where: { user: { email }, hatchedAt: null },
        select: { species: true, name: true },
      })
    : null;
  return (
    <CharactersView
      openVerify={verify === "1" || Boolean(initialName)}
      initialName={initialName}
      egg={pet}
    />
  );
}
