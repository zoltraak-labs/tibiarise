"use client";

import { Button, EmptyState, Input } from "@tibiarise/ui";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { type FormEvent, useEffect, useState } from "react";
import { retrospectibiaNameSchema } from "@/app/schemas/retrospectibia";
import { StoryDeck } from "@/components/retrospectibia/story-deck";
import { Link, useRouter } from "@/i18n/routing";
import { useRetrospective } from "@/queries/retrospectibia.queries";

export default function RetrospectibiaView() {
  const t = useTranslations("Retrospectibia");
  const router = useRouter();
  const searchParams = useSearchParams();
  const requested = searchParams.get("name")?.trim() ?? "";
  const [draft, setDraft] = useState(requested);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(requested);
  }, [requested]);
  const validRequest = retrospectibiaNameSchema.safeParse({ name: requested });
  const query = useRetrospective(validRequest.success ? requested : "");

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = retrospectibiaNameSchema.safeParse({ name: draft });
    if (!parsed.success) {
      setLocalError(t("entry.errorShort"));
      return;
    }
    setLocalError(null);
    router.push(`/retrospectibia?name=${encodeURIComponent(parsed.data.name)}`);
  };

  const close = () => {
    setDraft("");
    setLocalError(null);
    router.push("/retrospectibia");
  };

  const result = query.data;
  const showStory = result?.status === "ready";

  return (
    <>
      <section className="mx-auto flex min-h-[70dvh] w-full max-w-[720px] flex-col justify-center px-4 py-16 sm:px-8">
        <p className="font-mono text-[12px] uppercase tracking-[0.16em] text-brand-text">
          {t("entry.kicker")}
        </p>
        <h1 className="mt-3 font-display text-[clamp(48px,8vw,84px)] font-semibold leading-[0.95] tracking-[-0.03em] text-ink">
          Retrospectibia
        </h1>
        <p className="mt-4 max-w-[36rem] text-base leading-relaxed text-ink-2 sm:text-lg">
          {t("entry.subtitle")}
        </p>
        <p className="mt-2 font-mono text-[12px] text-ink-2">{t("range")}</p>

        <form
          onSubmit={onSubmit}
          className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <Input
            label={t("entry.label")}
            name="name"
            value={draft}
            placeholder={t("entry.placeholder")}
            autoComplete="off"
            autoCapitalize="words"
            spellCheck={false}
            error={localError ?? undefined}
            onChange={(event) => {
              setDraft(event.target.value);
              if (localError) setLocalError(null);
            }}
          />
          <Button type="submit" disabled={query.isFetching}>
            {query.isFetching ? t("entry.submitting") : t("entry.submit")}
          </Button>
        </form>

        {validRequest.success && query.isLoading ? (
          <p role="status" className="mt-6 font-mono text-[12px] text-ink-2">
            {t("loading")}
          </p>
        ) : null}

        {query.isError ? (
          <div className="mt-8" role="alert">
            <EmptyState
              tone="surface"
              title={t("error.title")}
              description={t("error.description")}
              action={
                <Button type="button" onClick={() => query.refetch()}>
                  {t("error.retry")}
                </Button>
              }
            />
          </div>
        ) : null}

        {result?.status === "not_found" ? (
          <div className="mt-8">
            <EmptyState
              tone="surface"
              title={t("notFound.title", { name: requested })}
              description={t("notFound.description")}
              action={
                <Button type="button" onClick={close}>
                  {t("notFound.action")}
                </Button>
              }
            />
          </div>
        ) : null}

        {result?.status === "empty" ? (
          <div className="mt-8">
            <EmptyState
              tone="surface"
              title={t("empty.title", { name: result.character.name })}
              description={t("empty.description")}
              action={
                <Button type="button" onClick={close}>
                  {t("empty.action")}
                </Button>
              }
              secondaryAction={
                <Link
                  href={`/character/${encodeURIComponent(result.character.name)}`}
                  className="inline-flex h-11 items-center rounded-full px-5 text-[13px] font-medium text-brand-text underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  {t("empty.profile")}
                </Link>
              }
            />
          </div>
        ) : null}

        {requested.length > 0 && !validRequest.success ? (
          <p className="mt-4 text-sm text-danger" role="alert">
            {t("entry.errorShort")}
          </p>
        ) : null}
        {result?.status === "invalid_name" ? (
          <p className="mt-4 text-sm text-danger" role="alert">
            {t("entry.errorShort")}
          </p>
        ) : null}
      </section>

      {showStory && result.status === "ready" ? (
        <StoryDeck
          key={result.character.name}
          cards={result.cards}
          characterName={result.character.name}
          onClose={close}
        />
      ) : null}
    </>
  );
}
