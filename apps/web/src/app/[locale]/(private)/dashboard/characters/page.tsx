import { redirect } from "@/i18n/routing";

/** The characters live on the overview now; old links keep their query. */
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ verify?: string; name?: string }>;
}) {
  const { locale } = await params;
  const { verify, name } = await searchParams;
  redirect({
    href: {
      pathname: "/dashboard",
      query: { ...(verify && { verify }), ...(name && { name }) },
    },
    locale,
  });
}
