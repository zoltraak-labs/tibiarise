import { Chip, ProfileFrame, VocationAvatar } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";

const CRUMB_LINK =
  "inline-flex min-h-11 items-center rounded-full text-ink-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:min-h-8";

/** Breadcrumb plus the hero card of a public party (read-only). */
export function PartyHeader({
  name,
  kindLabel,
  world,
  slug,
  createdLabel,
  description,
  members,
  meta,
}: {
  name: string;
  kindLabel: string;
  world: string;
  slug: string;
  createdLabel: string;
  description: string | null;
  members: {
    name: string;
    vocation: string | null;
    photoUrl?: string | null;
  }[];
  meta: string;
}) {
  const general = useTranslations("General");
  const visible = members.slice(0, 6);
  const hidden = members.length - visible.length;

  return (
    <>
      <nav aria-label={general("breadcrumbLabel")} className="px-1 pt-4">
        <ol className="flex flex-wrap items-center gap-x-1.5 text-[13px] text-ink-2">
          <li className="flex items-center gap-x-1.5">
            <Link href="/" className={CRUMB_LINK}>
              {general("home")}
            </Link>
            <span aria-hidden="true">›</span>
          </li>
          <li aria-current="page" className="min-w-0 truncate text-ink">
            {name}
          </li>
        </ol>
      </nav>

      <section
        aria-labelledby="public-party-title"
        className="flex flex-wrap items-end justify-between gap-5 rounded-[36px] bg-paper-2 p-5 shadow-[var(--shadow)] sm:p-7"
        style={{
          backgroundImage:
            "radial-gradient(70% 120% at 100% 0%, color-mix(in srgb, var(--brand) 20%, transparent), transparent 60%)",
        }}
      >
        <div className="min-w-0 flex-[1_1_420px]">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1
              id="public-party-title"
              className="min-w-0 break-words font-display text-[clamp(30px,5vw,40px)] font-semibold leading-[1.1] tracking-[-0.015em] text-ink"
              style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
            >
              {name}
            </h1>
            <Chip tone="brand" size="sm">
              {kindLabel}
            </Chip>
          </div>
          <p className="mt-1 text-[13px] text-ink-2">
            {world} · {createdLabel} · tibiarise.app/party/{slug}
          </p>
          {description ? (
            <p className="mt-3 max-w-[560px] text-[15px] leading-[1.6] text-ink-2 text-pretty">
              {description}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col items-start gap-2 sm:items-end">
          <ul className="flex">
            {visible.map((member, index) => (
              <li
                key={member.name}
                title={member.name}
                className={index > 0 ? "-ml-2.5" : undefined}
              >
                <span className="block rounded-full bg-paper-2 p-[3px]">
                  <ProfileFrame tier="none" size={40}>
                    <VocationAvatar
                      vocation={member.vocation}
                      name={member.name}
                      photoUrl={member.photoUrl}
                      size="fill"
                    />
                  </ProfileFrame>
                </span>
              </li>
            ))}
            {hidden > 0 ? (
              <li className="-ml-2.5">
                <span className="block rounded-full bg-paper-2 p-[3px]">
                  <span className="flex size-10 items-center justify-center rounded-full bg-paper-3 text-[13px] font-medium text-ink-2">
                    +{hidden}
                  </span>
                </span>
              </li>
            ) : null}
          </ul>
          <span className="text-[13px] text-ink-2">{meta}</span>
        </div>
      </section>
    </>
  );
}
