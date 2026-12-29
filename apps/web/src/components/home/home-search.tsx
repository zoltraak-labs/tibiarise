"use client";

import { MagnifyingGlass } from "@phosphor-icons/react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link, usePathname, useRouter } from "@/i18n/routing";
import { track } from "@/lib/analytics";
import { stripLoginRequiredParam } from "@/lib/safe-redirect";

const RECENT_KEY = "tibiarise:recent-searches";
const RECENT_MAX = 3;

function readRecent(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((n): n is string => typeof n === "string")
      : [];
  } catch {
    return [];
  }
}

function writeRecent(name: string) {
  try {
    const next = [name, ...readRecent().filter((n) => n !== name)].slice(
      0,
      RECENT_MAX,
    );
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Storage can be blocked; recents are a convenience only.
  }
}

/** Large pill search plus the last characters this browser looked up. */
export function HomeSearch() {
  const t = useTranslations("Homepage");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    setRecent(readRecent());
  }, []);

  useEffect(() => {
    if (searchParams.get("loginRequired") === "true") {
      // Fixed id: the effect can run more than once before the URL updates.
      toast.error(t("redirects.loginRequired"), { id: "login-required" });
      // Clear only the login notice flag; the preserved callbackUrl stays in
      // the URL so the login button can return the user to their intent.
      router.replace(
        `${pathname}${stripLoginRequiredParam(searchParams.toString())}`,
      );
    }
  }, [searchParams, t, router, pathname]);

  const onSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setError(t("form.name.error"));
      return;
    }
    setError(null);
    writeRecent(trimmed);
    track("character_searched", { source: "home" });
    router.push(`/character/${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <form
        onSubmit={onSubmit}
        className="mt-2.5 flex h-16 w-full max-w-[600px] items-center gap-2 rounded-full bg-paper-2 pl-4 sm:gap-3 sm:pl-6 pr-2 shadow-[var(--shadow-lg)]"
      >
        <MagnifyingGlass
          size={20}
          aria-hidden="true"
          className="hidden shrink-0 text-ink-2 sm:block"
        />
        <input
          type="search"
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-label={t("form.name.label")}
          aria-invalid={error ? true : undefined}
          placeholder={t("form.name.placeholder")}
          className="min-w-0 flex-1 bg-transparent text-base sm:text-[17px] text-ink outline-none placeholder:text-ink-3"
        />
        <button
          type="submit"
          className="flex h-12 shrink-0 items-center rounded-full bg-brand px-4 text-[14px] sm:px-6 sm:text-[15px] font-semibold text-[#0d0e10]"
        >
          {t("form.submit.label")}
        </button>
      </form>
      {error && (
        <p role="alert" className="text-[13px] text-danger">
          {error}
        </p>
      )}
      {recent.length > 0 && (
        <div className="flex flex-wrap justify-center gap-1.5 text-[13px]">
          <span className="px-1 py-1.5 text-ink-2">{t("recent")}</span>
          {recent.map((item) => (
            <Link
              key={item}
              href={`/character/${encodeURIComponent(item)}`}
              className="inline-flex min-h-9 items-center rounded-full bg-paper-3 px-3 text-ink"
            >
              {item}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
