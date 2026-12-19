import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { type AppLocale, formatNumber } from "@/lib/format";
import { countFollows } from "@/services/social/follow";
import { getSocialViewer } from "@/services/social/viewer";
import { FollowList } from "./follow-list";

/** Page shell of the followers and following lists of one character. */
export async function FollowListPage({
  locale,
  name,
  characterId,
  kind,
}: {
  locale: string;
  name: string;
  characterId: string;
  kind: "followers" | "following";
}) {
  const t = await getTranslations({ locale, namespace: "Social" });
  const [counts, viewer] = await Promise.all([
    countFollows(characterId),
    getSocialViewer(),
  ]);
  const base = `/character/${encodeURIComponent(name)}`;
  const n = (value: number) => formatNumber(value, locale as AppLocale);
  const tab = (active: boolean) =>
    `inline-flex h-11 items-center rounded-full px-5 text-[14px] ${
      active
        ? "bg-paper-2 font-medium text-ink shadow-[var(--shadow)]"
        : "text-ink-3"
    }`;
  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-4 px-4 pb-16 pt-2 sm:px-8">
      <nav aria-label={t("list.breadcrumb")} className="text-[13px] text-ink-3">
        <Link href={base} className="hover:underline">
          {name}
        </Link>
        {" / "}
        <span>{t(`list.${kind}`)}</span>
      </nav>
      <h1 className="text-[28px] font-semibold leading-tight text-ink">
        {t(`list.title.${kind}`, { name })}
      </h1>
      <div className="flex gap-1 rounded-full bg-paper-3 p-1 self-start">
        <Link
          href={`${base}/seguidores`}
          className={tab(kind === "followers")}
          aria-current={kind === "followers" ? "page" : undefined}
        >
          {t("list.tabFollowers", { count: n(counts.followers) })}
        </Link>
        <Link
          href={`${base}/seguindo`}
          className={tab(kind === "following")}
          aria-current={kind === "following" ? "page" : undefined}
        >
          {t("list.tabFollowing", { count: n(counts.following) })}
        </Link>
      </div>
      <FollowList
        name={name}
        kind={kind}
        actor={{
          signedIn: !!viewer,
          active: viewer?.active
            ? { id: viewer.active.id, name: viewer.active.name }
            : null,
          characters:
            viewer?.characters.map((c) => ({ id: c.id, name: c.name })) ?? [],
        }}
      />
      <p className="text-[12px] text-ink-3">{t("list.note")}</p>
    </div>
  );
}
