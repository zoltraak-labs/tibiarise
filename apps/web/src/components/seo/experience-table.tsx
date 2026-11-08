import { experienceForLevel } from "@/domains/public-party";

/**
 * Milestone levels shown in the table: every 10 up to 100, every 50 up to
 * 1000, every 100 up to 2000. Dense enough to answer "how much exp for level
 * X" searches without shipping thousands of rows.
 */
export const EXPERIENCE_TABLE_LEVELS: number[] = [
  ...Array.from({ length: 10 }, (_, i) => (i + 1) * 10),
  ...Array.from({ length: 18 }, (_, i) => 150 + i * 50),
  ...Array.from({ length: 10 }, (_, i) => 1100 + i * 100),
];

interface ExperienceTableProps {
  locale: string;
  title: string;
  intro: string;
  labels: { level: string; totalExperience: string; toNextLevel: string };
}

/**
 * Server-rendered Tibia experience table for the experience simulator page.
 * Searchers asking for "tibia experience table" land on the simulator, so the
 * page answers that question directly in crawlable HTML.
 */
export function ExperienceTable({
  locale,
  title,
  intro,
  labels,
}: ExperienceTableProps) {
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });

  return (
    <section
      aria-labelledby="experience-table-title"
      className="mx-auto w-full max-w-[1200px] px-4 pt-10 sm:px-8"
    >
      <div className="rounded-[22px] bg-paper-2 px-6 pt-5 pb-6 shadow-[var(--shadow)]">
        <h2
          id="experience-table-title"
          className="mb-2 font-display text-[24px] font-medium text-ink"
        >
          {title}
        </h2>
        <p className="mb-4 text-[14px] leading-relaxed text-ink-3">{intro}</p>

        <div className="max-h-[480px] overflow-y-auto rounded-[14px] bg-paper-3">
          <table className="w-full text-left text-[14px]">
            <thead className="sticky top-0 bg-paper-3 text-ink-3">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  {labels.level}
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">
                  {labels.totalExperience}
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">
                  {labels.toNextLevel}
                </th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums text-ink">
              {EXPERIENCE_TABLE_LEVELS.map((level) => (
                <tr key={level} className="border-t border-line">
                  <th scope="row" className="px-4 py-2 font-medium">
                    {level}
                  </th>
                  <td className="px-4 py-2 text-right">
                    {format.format(experienceForLevel(level))}
                  </td>
                  <td className="px-4 py-2 text-right text-ink-2">
                    {format.format(
                      experienceForLevel(level + 1) - experienceForLevel(level),
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
