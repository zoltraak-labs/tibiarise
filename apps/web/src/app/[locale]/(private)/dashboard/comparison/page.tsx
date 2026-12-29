import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { isPersonalDashboardOn } from "@/domains/dashboard/flag";
import { SELECTED_CHARACTER_COOKIE } from "@/domains/dashboard/selection";
import { getSessionUserId } from "@/lib/session-user";
import { accountTitle } from "@/services/account/account-title";
import { getPersonalDashboard } from "@/services/dashboard/get-personal-dashboard";
import { AccountError } from "@/views/dashboard/account-error";
import { ComparisonView } from "@/views/dashboard/comparison";

export async function generateMetadata(): Promise<Metadata> {
  return { title: await accountTitle("overview") };
}

export default async function Page() {
  const session = await auth();
  const email = session?.user?.email;
  const userId = await getSessionUserId();
  if (!email || !userId || !(await isPersonalDashboardOn(email, userId)))
    notFound();

  const selectedId = (await cookies()).get(SELECTED_CHARACTER_COOKIE)?.value;
  const data = await getPersonalDashboard({
    userId,
    email,
    riselings: false,
    selectedId,
  }).catch((error) => {
    console.error("Comparison failed", error);
    return undefined;
  });
  if (data === undefined) return <AccountError />;
  if (data === null) notFound();
  return <ComparisonView data={data} />;
}
