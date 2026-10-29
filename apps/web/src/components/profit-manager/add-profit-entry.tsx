"use client";

import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { toast } from "sonner";
import {
  useAddProfitEntry,
  useProfitHistory,
} from "@/queries/profit-manager.queries";
import { useGetUserCharacters } from "@/queries/user-data.query";
import { extractSessionData } from "@/utils/profit-manager/hunt-analyser";

interface HuntEntry {
  huntName: string;
  huntSession: string;
  preyCardsUsed: string;
  boostsValue: string;
}

interface AddProfitEntryParams {
  character?: string;
  setIsDialogOpen: (isOpen: boolean) => void;
}

const EMPTY_FORM: HuntEntry = {
  huntName: "",
  huntSession: "",
  preyCardsUsed: "",
  boostsValue: "",
};

const FIELD =
  "w-full bg-paper-3 px-4 text-base text-ink placeholder:text-ink-2 outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-brand sm:text-[14px]";

export const AddProfitEntry = ({
  character,
  setIsDialogOpen,
}: AddProfitEntryParams) => {
  const t = useTranslations("Dashboard.ProfitManagerPage");
  const id = useId();
  const session = useSession();
  const { refetch: refetchHistory } = useProfitHistory(character || "");
  const { data: characters } = useGetUserCharacters(
    session.data?.user?.email || "",
  );
  const [form, setForm] = useState<HuntEntry>(EMPTY_FORM);
  const addProfitEntryMutation = useAddProfitEntry();

  const handleChange = (
    e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>,
  ) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!character) {
      toast.error(t("errors.selectCharacter"));
      return;
    }

    const extracted = extractSessionData(form.huntSession);
    if (!extracted) {
      toast.error(t("errors.invalidSession"));
      return;
    }

    addProfitEntryMutation.mutate(
      {
        boostsValue: form.boostsValue || "0",
        huntDate: extracted.date.toISOString(),
        huntName: form.huntName,
        huntDuration: extracted.duration,
        xpGained: extracted.xpGained ?? undefined,
        preyCardsUsed: form.preyCardsUsed || "0",
        profit: extracted.grossProfit,
        world: characters?.find((char) => char.id === character)?.world || "",
        characterId: character,
      },
      {
        onSuccess: () => {
          refetchHistory();
          setForm(EMPTY_FORM);
          setIsDialogOpen(false);
        },
      },
    );
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <label htmlFor={`${id}-name`} className="flex flex-col gap-1.5">
        <span className="text-[13px] text-ink-2">{t("form.add.huntName")}</span>
        <input
          id={`${id}-name`}
          type="text"
          name="huntName"
          placeholder={t("form.add.huntNamePlaceholder")}
          value={form.huntName}
          onChange={handleChange}
          required
          className={`${FIELD} h-11 rounded-full`}
        />
      </label>

      <label htmlFor={`${id}-session`} className="flex flex-col gap-1.5">
        <span className="text-[13px] text-ink-2">
          {t("form.add.huntSession")}
        </span>
        <textarea
          id={`${id}-session`}
          name="huntSession"
          rows={5}
          placeholder={t("form.add.huntSessionPlaceholder")}
          value={form.huntSession}
          onChange={handleChange}
          required
          className={`${FIELD} max-h-[300px] resize-y rounded-[20px] py-3 font-mono sm:text-[12px]`}
        />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <label htmlFor={`${id}-prey`} className="flex min-w-0 flex-col gap-1.5">
          <span className="text-[13px] text-ink-2">
            {t("form.add.preyCards")}
          </span>
          <input
            id={`${id}-prey`}
            type="number"
            inputMode="numeric"
            min={0}
            name="preyCardsUsed"
            value={form.preyCardsUsed}
            onChange={handleChange}
            placeholder={t("form.add.preyCardsPlaceholder")}
            className={`${FIELD} h-11 rounded-full`}
          />
        </label>
        <label
          htmlFor={`${id}-boost`}
          className="flex min-w-0 flex-col gap-1.5"
        >
          <span className="text-[13px] text-ink-2">
            {t("form.add.boostValue")}
          </span>
          <input
            id={`${id}-boost`}
            type="number"
            inputMode="numeric"
            min={0}
            name="boostsValue"
            placeholder={t("form.add.boostValuePlaceholder")}
            value={form.boostsValue}
            onChange={handleChange}
            className={`${FIELD} h-11 rounded-full`}
          />
        </label>
      </div>

      <button
        type="submit"
        disabled={addProfitEntryMutation.isPending}
        className="mt-1 h-11 cursor-pointer rounded-full bg-brand text-[15px] font-semibold text-[#0d0e10] transition-[filter] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60"
      >
        {t("form.add.submit")}
      </button>
      <p className="text-center text-[13px] text-ink-2">
        {t.rich("tcNote", {
          tibiaTrade: (chunks) => (
            <a
              href="https://tibiatrade.gg/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-ink"
            >
              {chunks}
            </a>
          ),
        })}
      </p>
    </form>
  );
};
