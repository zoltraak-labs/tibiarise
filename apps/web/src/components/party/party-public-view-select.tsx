"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { updatePartyPublicView } from "@/app/actions/party.actions";
import { useInvalidatePartyData } from "@/queries/party.queries";

interface PartyPublicViewSelectProps {
  partyId: string;
  publicView: "XP" | "PROFIT";
}

export function PartyPublicViewSelect({
  partyId,
  publicView,
}: PartyPublicViewSelectProps) {
  const t = useTranslations("Dashboard.PartyTrackerPage.publicView");
  const [loading, setLoading] = useState(false);
  const { invalidateAll } = useInvalidatePartyData();

  const handleChange = async (value: "XP" | "PROFIT") => {
    if (value === publicView) return;

    setLoading(true);
    try {
      const result = await updatePartyPublicView(partyId, value);
      if (!result.ok) {
        toast.error(t("error"));
        return;
      }
      invalidateAll(partyId);
      toast.success(t("updated"));
    } catch {
      toast.error(t("error"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="inline-flex items-center gap-2">
      <span className="font-mono text-[10px] text-ink-3 whitespace-nowrap">
        {t("label")}
      </span>
      <Select
        value={publicView}
        onValueChange={(value) => handleChange(value as "XP" | "PROFIT")}
        disabled={loading}
      >
        <SelectTrigger className="h-[31px] w-[112px] rounded-sm border-border-strong bg-paper-2 px-3 text-[12px] text-ink">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="XP">{t("xp")}</SelectItem>
          <SelectItem value="PROFIT">{t("profit")}</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
