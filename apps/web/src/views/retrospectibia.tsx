"use client";

import { Button, EmptyState, Input } from "@tibiarise/ui";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { type FormEvent, useEffect, useState } from "react";
import { retrospectibiaNameSchema } from "@/app/schemas/retrospectibia";
import { StoryArt, stageFor } from "@/components/retrospectibia/story-art";
import { StoryDeck } from "@/components/retrospectibia/story-deck";
import { Link, useRouter } from "@/i18n/routing";
import { track } from "@/lib/analytics";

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
    // Replace, so Back leaves the story for good and does not reopen it.
    router.replace("/retrospectibia");
  };

  const result = query.data;
  const status = result?.status;
  const cardCount = result?.status === "ready" ? result.cards.length : 0;
  useEffect(() => {
    if (status === "ready" || status === "empty" || status === "not_found") {
      track("retrospectibia_requested", { status, cards: cardCount });
    }
  }, [status, cardCount]);

  const showStory = result?.status === "ready";
  const lookingUp = query.isFetching;

  return (
    <>
      <section className="mx-auto w-full max-w-[1200px] px-4 pb-16 pt-8 sm:px-8 lg:pt-14">
        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(280px,420px)] lg:gap-16">
          <div className="min-w-0">
            <p className="font-mono text-[12px] uppercase tracking-[0.16em] text-brand-text">
              {t("entry.kicker")}
            </p>
            <h1 className="mt-3 font-display text-[clamp(48px,8vw,84px)] font-semibold leading-[0.95] tracking-[-0.03em] text-ink">
              Retrospectibia
            </h1>
            <p className="mt-4 max-w-[36rem] text-lg leading-snug text-ink sm:text-xl">
              {t("entry.subtitle")}
            </p>
            <p className="mt-3 max-w-[36rem] text-sm leading-relaxed text-ink-3">
              {t("entry.note")}
            </p>
            <p className="mt-1 font-mono text-[12px] text-ink-3">
              {t("range")}
            </p>

            <form
              onSubmit={onSubmit}
              className="mt-8 flex max-w-[36rem] flex-col gap-3"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <Input
                  label={t("entry.label")}
                  name="name"
                  value={draft}
                  placeholder={t("entry.placeholder")}
                  autoComplete="off"
                  autoCapitalize="words"
                  spellCheck={false}
                  error={localError ?? undefined}
                  className="bg-paper-2 shadow-[var(--shadow)] placeholder:text-ink-3 placeholder:opacity-100 hover:bg-paper-2 focus-visible:bg-paper-2"
                  onChange={(event) => {
                    setDraft(event.target.value);
                    if (localError) setLocalError(null);
                  }}
                />
                <Button
                  type="submit"
                  disabled={lookingUp}
                  aria-busy={lookingUp}
                  className="h-11 w-full min-h-11 shrink-0 sm:w-auto sm:min-h-11"
                >
                  {lookingUp ? (
                    <>
                      <span
                        aria-hidden="true"
                        className="mr-2 size-3.5 animate-spin rounded-full border-2 border-[#0d0e10]/30 border-t-[#0d0e10]"
                      />
                      {t("entry.submitting")}
                    </>
                  ) : (
                    t("entry.submit")
                  )}
                </Button>
              </div>
              <p className="text-sm text-ink-3">{t("entry.hint")}</p>
            </form>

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
                  description={t("empty.description", {
                    name: result.character.name,
                  })}
                  action={
                    <Button asChild>
                      <Link
                        href={`/character/${encodeURIComponent(result.character.name)}`}
                      >
                        {t("empty.profile")}
                      </Link>
                    </Button>
                  }
                  secondaryAction={
                    <Button type="button" variant="outline" onClick={close}>
                      {t("empty.action")}
                    </Button>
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
          </div>

          <ExampleCard />
        </div>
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

/** A sample of the card someone gets, in the same shape as the story. */
function ExampleCard() {
  const t = useTranslations("Retrospectibia");

  return (
    <figure
      className="relative overflow-hidden rounded-[28px] p-6 text-[#0d0e10] shadow-[var(--shadow)] sm:p-8"
      style={{ backgroundColor: stageFor("xp").background }}
    >
      <StoryArt art="stripes" />
      <div className="relative">
        <figcaption className="inline-block rounded-full bg-[#0d0e10] px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#f2f2ef]">
          {t("entry.example.kicker")}
        </figcaption>
        <p className="mt-10 font-mono text-[12px] font-medium uppercase tracking-[0.16em]">
          {t("cards.xp.kicker")}
        </p>
        <p className="mt-2 font-display text-[clamp(72px,9vw,120px)] font-semibold leading-[0.9] tracking-[-0.04em]">
          {t("entry.example.figure")}
        </p>
        <p className="mt-4 max-w-[26rem] text-lg font-medium leading-snug">
          {t("entry.example.line")}
        </p>
      </div>
    </figure>
  );
}
