import { ProfileFrame, VocationAvatar } from "@tibiarise/ui";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { type AppLocale, formatCompact, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

interface Gainer {
  id: string;
  characterName: string;
  value: number;
  level: number;
  vocation: string | null;
  photoUrl?: string | null;
}

/** "Quem mais upou ontem": top XP gainers of the latest day, names link to the profile. */
export async function TopGainersCard({ gainers }: { gainers: Gainer[] }) {
  const t = await getTranslations("Homepage.Bento");
  const locale = (await getLocale()) as AppLocale;

  return (
    <section
      aria-labelledby="home-top-gainers"
      data-reveal=""
      className="min-w-0 flex-[999_1_560px] rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2
            id="home-top-gainers"
            className="font-display text-[26px] font-semibold tracking-[-0.015em] text-ink"
            style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
          >
            {t("risingStars.title")}
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-2">
            {t("risingStars.subtitle")}
          </p>
        </div>
        <Link
          href="/world"
          className="inline-flex min-h-11 items-center rounded-full bg-paper-3 px-4 text-[13px] text-ink"
        >
          {t("risingStars.cta")}
        </Link>
      </div>

      {gainers.length > 0 ? (
        <ol className="mt-4 flex flex-col gap-1.5">
          {gainers.map((gainer, index) => (
            <li key={gainer.id}>
              <Link
                href={`/character/${encodeURIComponent(gainer.characterName)}`}
                className={cn(
                  "lift flex items-center gap-3 rounded-[20px] px-3 py-3 text-ink sm:gap-4 sm:px-3.5",
                  index === 0 && "bg-paper-3",
                )}
              >
                <span
                  className={cn(
                    "w-7 text-xl font-semibold tabular-nums",
                    index === 0 ? "text-brand-text" : "text-ink-2",
                  )}
                >
                  {index + 1}
                </span>
                <ProfileFrame tier="none" size={52}>
                  <VocationAvatar
                    vocation={gainer.vocation}
                    name={gainer.characterName}
                    photoUrl={gainer.photoUrl}
                    size="fill"
                  />
                </ProfileFrame>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-semibold">
                    {gainer.characterName}
                  </span>
                  <span className="block text-[13px] text-ink-2">
                    {t("risingStars.level", { level: gainer.level })}
                  </span>
                </span>
                <span className="shrink-0 text-lg font-semibold tracking-[-0.02em] text-brand-text tabular-nums">
                  <span className="sm:hidden">
                    +{formatCompact(gainer.value, locale)}
                  </span>
                  <span className="hidden sm:inline">
                    +{formatNumber(gainer.value, locale)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p className="py-6 text-center text-sm text-ink-2">
          {t("risingStars.empty")}
        </p>
      )}
    </section>
  );
}
