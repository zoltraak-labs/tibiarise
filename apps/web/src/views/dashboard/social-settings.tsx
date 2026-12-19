"use client";

import { SOCIAL_NETWORKS, type SocialNetwork } from "@tibiarise/shared";
import { Switch } from "@tibiarise/ui";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { CharacterAvatar } from "@/components/social/character-avatar";
import { Link } from "@/i18n/routing";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import type { SocialSettingsData } from "@/services/social/types";

const PREFIX: Record<SocialNetwork, string> = {
  twitch: "twitch.tv/",
  kick: "kick.com/",
  youtube: "youtube.com/@",
  instagram: "instagram.com/",
  tiktok: "tiktok.com/@",
  x: "x.com/",
};

const CARD = "rounded-[28px] bg-paper-2 p-6 shadow-[var(--shadow)]";

function SettingSwitch({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer items-center justify-between gap-4 py-3"
    >
      <span className="min-w-0">
        <span className="block font-medium text-ink">{title}</span>
        {description && (
          <span className="block text-[13px] text-ink-3">{description}</span>
        )}
      </span>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

export function SocialSettingsView({
  initial,
}: {
  initial: SocialSettingsData;
}) {
  const t = useTranslations("Social.settings");
  const tn = useTranslations("Social.networks");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const firstId = initial.characters[0]?.id ?? null;
  const [followAs, setFollowAs] = useState(
    initial.characters.find((c) => c.id === initial.followAsCharacterId)?.id ??
      firstId,
  );
  const [links, setLinks] = useState<Record<SocialNetwork, string>>(
    () =>
      Object.fromEntries(
        SOCIAL_NETWORKS.map((n) => [n, initial.links[n] ?? ""]),
      ) as Record<SocialNetwork, string>,
  );
  const [invalid, setInvalid] = useState<Set<string>>(new Set());
  const [flags, setFlags] = useState({
    showOtherCharacters: initial.showOtherCharacters,
    showFollowing: initial.showFollowing,
    showFollowers: initial.showFollowers,
  });
  const [chars, setChars] = useState(
    initial.characters.map((c) => ({
      id: c.id,
      showSocialLinks: c.showSocialLinks,
      hiddenFromOwnerList: c.hiddenFromOwnerList,
    })),
  );
  const patch = (id: string, change: Partial<(typeof chars)[number]>) =>
    setChars((list) =>
      list.map((c) => (c.id === id ? { ...c, ...change } : c)),
    );

  if (initial.characters.length === 0) {
    return (
      <div className="mx-auto w-full max-w-[1200px] px-4 pb-16 sm:px-8">
        <h1 className="px-1 pt-2 text-[34px] font-semibold text-ink">
          {t("title")}
        </h1>
        <p className={cn(CARD, "mt-4 text-ink-3")}>{t("noCharacters")}</p>
      </div>
    );
  }

  const save = () => {
    startTransition(async () => {
      const filled = Object.fromEntries(
        SOCIAL_NETWORKS.map((n) => [n, links[n].trim()]).filter(
          ([, value]) => value,
        ),
      );
      const response = await fetch("/api/user/social", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          followAsCharacterId: followAs,
          links: filled,
          ...flags,
          characters: chars,
        }),
      }).catch(() => null);
      if (!response?.ok) {
        const body = response ? await response.json().catch(() => null) : null;
        setInvalid(new Set<string>(body?.fields ?? []));
        toast.error(body?.fields?.length ? t("invalidLinks") : t("error"));
        return;
      }
      setInvalid(new Set());
      track("social_settings_saved", {
        links_count: Object.keys(filled).length,
        show_other_characters: flags.showOtherCharacters,
        show_following: flags.showFollowing,
        show_followers: flags.showFollowers,
        follow_as_changed: followAs !== initial.followAsCharacterId,
      });
      toast.success(t("saved"));
      router.refresh();
    });
  };

  const sub = (c: SocialSettingsData["characters"][number]) =>
    t(c.verified ? "characterSub" : "characterSubUnverified", {
      level: c.level,
      world: c.world,
      vocation: c.vocation ?? "",
    });

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[1200px] flex-col gap-4 px-4 pb-16 sm:px-8">
      <div className="px-1 pt-2">
        <p className="text-[13px] text-ink-3">
          <Link href="/dashboard/settings" className="hover:underline">
            {t("back")}
          </Link>
        </p>
        <h1 className="text-[clamp(30px,5vw,40px)] font-semibold leading-[1.1] text-ink">
          {t("title")}
        </h1>
      </div>

      <section className={CARD} aria-labelledby="social-follow-as">
        <h2 id="social-follow-as" className="font-medium text-ink">
          {t("followAs.title")}
        </h2>
        <p className="mb-3 text-[13px] text-ink-3">
          {t("followAs.description")}
        </p>
        <div
          role="radiogroup"
          aria-labelledby="social-follow-as"
          className="flex flex-wrap gap-2"
        >
          {initial.characters.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={followAs === c.id}
              onClick={() => setFollowAs(c.id)}
              className={cn(
                "flex min-h-11 cursor-pointer items-center gap-3 rounded-full bg-paper-3 py-1.5 pr-5 pl-1.5 text-left",
                followAs === c.id &&
                  "bg-brand-tint shadow-[inset_0_0_0_2px_var(--brand)]",
              )}
            >
              <CharacterAvatar
                character={{ ...c, avatarUrl: null }}
                size={36}
              />
              <span>
                <span className="block text-[14px] font-medium text-ink">
                  {c.name}
                </span>
                <span className="block text-[12px] text-ink-3">{sub(c)}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className={CARD} aria-labelledby="social-links">
        <h2 id="social-links" className="font-medium text-ink">
          {t("links.title")}
        </h2>
        <p className="text-[13px] text-ink-3">{t("links.verifiedOnly")}</p>
        <p className="mb-3 text-[13px] text-ink-3">{t("links.hint")}</p>
        <div className="grid gap-2 md:grid-cols-2">
          {SOCIAL_NETWORKS.map((network) => (
            <label
              key={network}
              className={cn(
                "flex min-h-11 items-center gap-2 rounded-full bg-paper-3 px-4 text-[14px]",
                invalid.has(network) &&
                  "shadow-[inset_0_0_0_1.5px_var(--danger)]",
              )}
            >
              <span className="w-[78px] shrink-0 text-ink-3">
                {tn(network)}
              </span>
              <span className="text-ink-3">{PREFIX[network]}</span>
              <input
                value={links[network]}
                onChange={(event) =>
                  setLinks((current) => ({
                    ...current,
                    [network]: event.target.value,
                  }))
                }
                placeholder={t("links.placeholder")}
                aria-invalid={invalid.has(network)}
                maxLength={200}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-3"
              />
            </label>
          ))}
        </div>
        <h3 className="mt-5 mb-2 text-[13px] font-medium text-ink-3">
          {t("links.showOn")}
        </h3>
        <div className="flex flex-wrap gap-2">
          {initial.characters.map((c) => {
            const on = chars.find((x) => x.id === c.id)?.showSocialLinks;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={!!on}
                disabled={!c.verified}
                onClick={() => patch(c.id, { showSocialLinks: !on })}
                className={cn(
                  "min-h-11 cursor-pointer rounded-full px-4 text-[13px] disabled:cursor-default disabled:opacity-45",
                  on
                    ? "bg-brand-tint text-brand-text"
                    : "bg-paper-3 text-ink-3",
                )}
              >
                {c.verified
                  ? c.name
                  : t("links.chipUnverified", { name: c.name })}
              </button>
            );
          })}
        </div>
      </section>

      <section className={cn(CARD, "py-3")} aria-label={t("privacy.title")}>
        <div className="divide-y divide-border">
          <SettingSwitch
            title={t("privacy.otherCharacters.title")}
            description={t("privacy.otherCharacters.description")}
            checked={flags.showOtherCharacters}
            onChange={(value) =>
              setFlags((f) => ({ ...f, showOtherCharacters: value }))
            }
          />
          <SettingSwitch
            title={t("privacy.following.title")}
            description={t("privacy.following.description")}
            checked={flags.showFollowing}
            onChange={(value) =>
              setFlags((f) => ({ ...f, showFollowing: value }))
            }
          />
          <SettingSwitch
            title={t("privacy.followers.title")}
            description={t("privacy.followers.description")}
            checked={flags.showFollowers}
            onChange={(value) =>
              setFlags((f) => ({ ...f, showFollowers: value }))
            }
          />
        </div>
      </section>

      {flags.showOtherCharacters && (
        <section className={cn(CARD, "py-3")} aria-labelledby="social-list">
          <h2 id="social-list" className="mt-3 font-medium text-ink">
            {t("list.title")}
          </h2>
          <p className="mb-1 text-[13px] text-ink-3">{t("list.description")}</p>
          <div className="divide-y divide-border">
            {initial.characters.map((c) => (
              <SettingSwitch
                key={c.id}
                title={c.name}
                description={sub(c)}
                checked={!chars.find((x) => x.id === c.id)?.hiddenFromOwnerList}
                onChange={(value) =>
                  patch(c.id, { hiddenFromOwnerList: !value })
                }
              />
            ))}
          </div>
        </section>
      )}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => router.push("/dashboard/settings")}
          className="h-11 cursor-pointer rounded-full bg-paper-3 px-5 text-[14px] text-ink"
        >
          {t("cancel")}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={save}
          className="h-11 cursor-pointer rounded-full bg-brand px-6 text-[14px] font-semibold text-[#15161A] disabled:opacity-60"
        >
          {t("save")}
        </button>
      </div>
    </div>
  );
}
