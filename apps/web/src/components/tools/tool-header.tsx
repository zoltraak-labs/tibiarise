import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";

interface ToolCrumb {
  label: string;
  href: string;
}

interface ToolHeaderProps {
  /** Label of the Arsenal crumb, e.g. "Arsenal". */
  backLabel: string;
  title: string;
  description?: string;
  /** Extra crumbs between Arsenal and the current page (e.g. the lobby of a room). */
  trail?: ToolCrumb[];
  /** Label of the current page in the trail when it differs from the title. */
  currentLabel?: string;
  /** Set to false when the page renders its own h1 (the boss room). */
  showTitle?: boolean;
}

const CRUMB_LINK =
  "inline-flex min-h-11 items-center rounded-full text-ink-3 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:min-h-8";

/**
 * The single breadcrumb of an Arsenal tool ("Início › Arsenal › Loot Split"),
 * followed by the Fraunces title and its one-line description.
 */
export function ToolHeader({
  backLabel,
  title,
  description,
  trail = [],
  currentLabel,
  showTitle = true,
}: ToolHeaderProps) {
  const general = useTranslations("General");
  const crumbs: ToolCrumb[] = [
    { label: general("home"), href: "/" },
    { label: backLabel, href: "/tools" },
    ...trail,
  ];

  return (
    <div className="px-1 pb-1 pt-4">
      <nav aria-label={general("breadcrumbLabel")}>
        <ol className="flex flex-wrap items-center gap-x-1.5 text-[13px] text-ink-3">
          {crumbs.map((crumb) => (
            <li key={crumb.href} className="flex items-center gap-x-1.5">
              <Link href={crumb.href} className={CRUMB_LINK}>
                {crumb.label}
              </Link>
              <span aria-hidden="true">›</span>
            </li>
          ))}
          <li aria-current="page" className="truncate text-ink">
            {currentLabel ?? title}
          </li>
        </ol>
      </nav>
      {showTitle && (
        <h1
          className="mt-1 font-display text-[40px] font-semibold leading-[1.1] tracking-[-0.025em] text-ink sm:text-[46px]"
          style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
        >
          {title}
        </h1>
      )}
      {description && <p className="mt-1 text-ink-3">{description}</p>}
    </div>
  );
}

/** Shared page container for the Arsenal tools: 1200px, 32px gutters, 16px gap. */
export const TOOL_PAGE_CLASS =
  "mx-auto flex min-h-dvh w-full max-w-[1200px] flex-col gap-4 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-2 sm:px-8 lg:pb-16";
