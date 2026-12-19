import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { accountTitle } from "@/services/account/account-title";
import { getFeed } from "@/services/social/feed";
import { getSocialViewer } from "@/services/social/viewer";
import { FollowingFeedView } from "@/views/dashboard/following-feed";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Social.feed");
  return { title: await accountTitle({ text: t("title") }) };
}

export default async function FollowingPage() {
  const viewer = await getSocialViewer();
  if (!viewer) redirect("/login");
  const feed = await getFeed(viewer);
  return (
    <FollowingFeedView
      feed={feed}
      activeName={viewer.active?.name ?? null}
      actor={{
        signedIn: true,
        active: viewer.active
          ? { id: viewer.active.id, name: viewer.active.name }
          : null,
        characters: viewer.characters.map((c) => ({ id: c.id, name: c.name })),
      }}
    />
  );
}
