"use client";

import { GlobeIcon, LockIcon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { togglePublicProfile } from "@/app/actions/party.actions";
import { useInvalidatePartyData } from "@/queries/party.queries";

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
      const result = await togglePublicProfile(partyId);
      if (!result.ok) {
        toast.error(t("visibility.error"));
        return;
      }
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
      className={`inline-flex h-[42px] items-center gap-2 rounded-full px-4 text-[14px] transition-colors cursor-pointer disabled:opacity-50 ${
        isPublic
          ? "bg-brand-tint text-brand-text hover:opacity-90"
          : "bg-paper-3 text-ink hover:bg-paper-4"
      }`}
    >
      {isPublic ? (
        <>
          <GlobeIcon size={14} />
          {t("visibility.public")}
        </>
      ) : (
        <>
          <LockIcon size={14} />
          {t("visibility.private")}
        </>
      )}
    </button>
  );
}
