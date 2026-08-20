import { MagnifyingGlassIcon } from "@phosphor-icons/react/dist/ssr";
import { getTranslations } from "next-intl/server";
import { CharacterSearchForm } from "@/components/characters/character-search-form";
import { Link } from "@/i18n/routing";

/**
 * Rendered when a character lookup misses.
 *
 * The route previously called bare `notFound()` with no boundary anywhere under
 * `app/`, so a missed lookup fell through to the stock Next error page: no
 * shell, no locale, no search, and no way back except the browser's back button.
 * The recovery copy below was already written in all three dictionaries and had
 * no reader.
 *
 * Next does not pass route params to this file, so the requested name is not
 * available here. The search field is deliberately the primary element instead
 * of a static apology.
 *
 * Known limitation: this app has no root `app/layout.tsx` — `<html>` is emitted
 * by `[locale]/(public)/layout.tsx` — so Next serves the initial SSR payload in
 * its bare `__next_error__` document without a `lang` attribute. The shell,
 * theme, and fonts all arrive on hydration, but a crawler reading only the
 * first response sees no `lang`. Fixing that means hoisting a root layout,
 * which touches all three route groups and is deliberately out of scope here.
 */
export default async function CharacterNotFound() {
  const t = await getTranslations("CharacterPage");

  return (
    <div className="px-8 py-16 md:py-20">
      <div className="mx-auto flex max-w-[560px] flex-col items-start gap-6">
        <div className="flex h-11 w-11 items-center justify-center rounded-sm border border-border bg-paper-2">
          <MagnifyingGlassIcon
            size={18}
            className="text-ink-3"
            aria-hidden="true"
          />
        </div>

        <div>
          <h1 className="text-[30px] font-medium leading-tight tracking-[-0.03em] text-ink">
            {t("notFoundHeading")}
          </h1>
          <p className="mt-3 text-[14px] leading-relaxed text-ink-3">
            {t("notFoundBody")}
          </p>
        </div>

        <CharacterSearchForm className="w-full max-w-[320px]" />

        <nav
          aria-label={t("notFoundElsewhere")}
          className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-5 font-mono text-[12px]"
        >
          <Link href="/world" className="text-sage hover:underline">
            {t("notFoundRankings")}
          </Link>
          <Link href="/tools" className="text-sage hover:underline">
            {t("notFoundTools")}
          </Link>
          <Link href="/" className="text-sage hover:underline">
            {t("notFoundHome")}
          </Link>
        </nav>
      </div>
    </div>
  );
}
