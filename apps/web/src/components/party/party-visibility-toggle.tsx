"use client";

import { togglePublicProfile } from "@/app/actions/party.actions";
import { useInvalidatePartyData } from "@/queries/party.queries";
import { GlobeIcon, LockIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

interface PartyVisibilityToggleProps {
  partyId: string;
  isPublic: boolean;
  slug: string | null;
}

export function PartyVisibilityToggle({
  partyId,
  isPublic,
  slug,
}: PartyVisibilityToggleProps) {
  const t = useTranslations("Dashboard.PartyTrackerPage");
  const [loading, setLoading] = useState(false);
  const { invalidateAll } = useInvalidatePartyData();

  const handleToggle = async () => {
    setLoading(true);
    try {
      await togglePublicProfile(partyId);
      invalidateAll(partyId);
      toast.success(
        isPublic ? t("visibility.madePrivate") : t("visibility.madePublic"),
      );
    } catch {
      toast.error(t("visibility.error"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleToggle}
      disabled={loading}
      className={`inline-flex items-center gap-1.5 font-sans text-[12px] rounded-sm px-3 py-[7px] border transition-colors cursor-pointer disabled:opacity-50 ${
        isPublic
          ? "bg-sage-light border-sage-mid text-sage-dark hover:opacity-90"
          : "bg-paper-2 border-border-strong text-ink-3 hover:text-ink"
      }`}
    >
      {isPublic ? (
        <>
          <GlobeIcon size={11} />
          {t("visibility.public")}
        </>
      ) : (
        <>
          <LockIcon size={11} />
          {t("visibility.private")}
        </>
      )}
    </button>
  );
}
