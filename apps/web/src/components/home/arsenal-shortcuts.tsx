import { getTranslations } from "next-intl/server";
import { withoutDisabledTools } from "@/domains/boss-room/flag";
import { Link } from "@/i18n/routing";

const TOOLS = [
  {
    key: "lootSplit",
    href: "/tools/loot-split",
    icon: "M4 7h16v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z M8 7V5a4 4 0 0 1 8 0v2 M12 11v6 M9 14h6",
    tone: "bg-[#FFEDE3] text-[#B94A14] dark:bg-[#2E1D14] dark:text-[#FFA676]",
  },
  {
    key: "charmFinder",
    href: "/tools/charm-finder",
    icon: "M12 3l2.5 5.5L20 10l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-1.5z",
    tone: "bg-[#ECECFF] text-[#4B4CD6] dark:bg-[#1E1F38] dark:text-[#A9AAFF]",
  },
  {
    key: "compare",
    href: "/tools/compare-characters",
    icon: "M7 4v16 M17 4v16 M3 8h8 M13 16h8",
    tone: "bg-[#E3F6EB] text-[#167A43] dark:bg-[#16281F] dark:text-[#6BE3A2]",
  },
  {
    key: "simulator",
    href: "/tools/experience-simulator",
    icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3 2",
    tone: "bg-[#FBF1D6] text-[#8A5A08] dark:bg-[#2A2414] dark:text-[#F6D365]",
  },
  {
    key: "boss",
    href: "/tools/boss-companion",
    icon: "M4 10v4 M8 7v10 M12 4v16 M16 7v10 M20 10v4",
    tone: "bg-[#FFE6F1] text-[#B0306E] dark:bg-[#331626] dark:text-[#FF8FC4]",
  },
] as const;

/** Arsenal shortcuts under the feed. */
export async function ArsenalShortcuts() {
  const t = await getTranslations("Homepage.shortcuts");

  return (
    <ul
      data-reveal=""
      className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4"
    >
      {withoutDisabledTools(TOOLS).map((tool) => (
        <li key={tool.key}>
          <Link
            href={tool.href}
            className="lift flex h-full flex-col gap-2.5 rounded-[28px] bg-paper-2 p-[22px] text-ink shadow-[var(--shadow)]"
          >
            <span
              className={`flex size-11 items-center justify-center rounded-[14px] ${tool.tone}`}
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={tool.icon} />
              </svg>
            </span>
            <span className="text-base font-semibold">
              {t(`${tool.key}.name`)}
            </span>
            <span className="text-[13px] text-ink-2">
              {t(`${tool.key}.desc`)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
