"use client";

import { Button } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { CreatePartyDialog } from "@/components/party/create-party-dialog";
import { PartyCard, PartyCardSkeleton } from "@/components/party/party-card";
import { useUserParties } from "@/queries/party.queries";

export const PartyListView = () => {
  const t = useTranslations("Dashboard.PartyTrackerPage");
  const { data: parties, isLoading, error } = useUserParties();

  return (
    <div className="px-8 py-6 pb-12 min-h-dvh">
      {/* Header */}
      <div className="flex items-start justify-between mb-7">
        <div>
          <h1 className="text-[28px] font-medium tracking-[-0.025em] text-ink mb-1">
            {t("title")}
          </h1>
          <div className="font-mono text-[12px] text-ink-3">
            {t("subtitle")}
          </div>
        </div>
        <CreatePartyDialog />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[14px]">
          {Array.from({ length: 3 }).map((_, idx) => (
            <PartyCardSkeleton key={idx} />
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-col items-center py-16 gap-4 border border-terra/30 rounded-md bg-terra/5 text-center"
        >
          <p className="text-terra font-mono text-[12px]">
            {t("errors.loadFailed")}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.location.reload()}
          >
            {t("errors.retry")}
          </Button>
        </div>
      ) : !parties || parties.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-4 border border-dashed border-border rounded-md bg-paper-2 text-center">
          <div className="w-12 h-12 rounded-full bg-paper-3 border border-border flex items-center justify-center">
            <svg
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              viewBox="0 0 24 24"
              className="text-ink-3"
            >
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
          <div>
            <p className="text-[14px] font-medium text-ink mb-1">
              {t("noPartiesTitle")}
            </p>
            <p className="font-mono text-[12px] text-ink-3 max-w-sm mx-auto">
              {t("noPartiesDescription")}
            </p>
          </div>
          <CreatePartyDialog />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[14px]">
          {parties.map((party) => (
            <PartyCard key={party.id} party={party} />
          ))}
        </div>
      )}
    </div>
  );
};
