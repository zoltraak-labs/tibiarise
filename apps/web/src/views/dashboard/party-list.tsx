"use client";

import { useTranslations } from "next-intl";
import { DISPLAY_FONT } from "@/components/dashboard/account-glyphs";
import { CreatePartyDialog } from "@/components/party/create-party-dialog";
import { PartyCard, PartyCardSkeleton } from "@/components/party/party-card";
import { useUserParties } from "@/queries/party.queries";

export const PartyListView = () => {
  const t = useTranslations("Dashboard.PartyTrackerPage");
  const { data: parties, isLoading, error } = useUserParties();

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[1200px] flex-col gap-4 px-4 pb-16 sm:px-8">
      <header className="flex flex-wrap items-center justify-between gap-4 px-1 pt-2">
        <div className="min-w-0">
          <h1
            className="font-display text-[clamp(34px,6vw,46px)] font-semibold leading-[1.1] tracking-[-0.025em] text-ink"
            style={DISPLAY_FONT}
          >
            {t("panel.listTitle")}
          </h1>
          <p className="mt-1 text-ink-3">{t("panel.listSubtitle")}</p>
        </div>
        {parties && parties.length > 0 && <CreatePartyDialog />}
      </header>

      {isLoading ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,340px),1fr))] gap-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <PartyCardSkeleton key={idx} />
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-col items-center gap-4 rounded-[32px] bg-paper-2 px-6 py-14 text-center shadow-[var(--shadow)]"
        >
          <p className="text-[14px] text-danger">{t("errors.loadFailed")}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="h-11 cursor-pointer rounded-full bg-paper-3 px-5 text-[14px] text-ink hover:bg-paper-4 focus-visible:outline-2 focus-visible:outline-brand"
          >
            {t("errors.retry")}
          </button>
        </div>
      ) : !parties || parties.length === 0 ? (
        <section
          aria-labelledby="parties-empty"
          className="flex flex-col items-center gap-4 rounded-[32px] border-[1.5px] border-dashed border-ink-4 bg-paper-2 px-6 py-14 text-center"
        >
          <h2
            id="parties-empty"
            className="font-display text-[26px] font-semibold text-ink"
            style={DISPLAY_FONT}
          >
            {t("noPartiesTitle")}
          </h2>
          <p className="max-w-[440px] text-[14px] text-ink-3">
            {t("noPartiesDescription")}
          </p>
          <CreatePartyDialog />
        </section>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,340px),1fr))] gap-4">
          {parties.map((party) => (
            <PartyCard key={party.id} party={party} />
          ))}
        </div>
      )}
    </div>
  );
};
