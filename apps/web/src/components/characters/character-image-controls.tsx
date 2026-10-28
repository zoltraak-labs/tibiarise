"use client";

import { useQuery } from "@tanstack/react-query";
import { Button } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useRouter } from "@/i18n/routing";

type ImageKind = "avatar" | "banner";

async function fetchOwnership(name: string): Promise<boolean> {
  const response = await fetch(
    `/api/character/${encodeURIComponent(name)}/image`,
  );
  if (!response.ok) return false;
  const body = (await response.json()) as { owner: boolean };
  return body.owner;
}

/**
 * Owner controls for the profile images, and a report button for visitors.
 * Shown only on verified characters; the server decides who the owner is.
 */
export function CharacterImageControls({
  name,
  hasBanner,
  hasAvatar,
  canReport,
  reportTargetId,
}: {
  name: string;
  hasBanner: boolean;
  hasAvatar: boolean;
  canReport: boolean;
  reportTargetId: string | null;
}) {
  const t = useTranslations("CharacterPage.images");
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<ImageKind>("avatar");
  const [busy, setBusy] = useState(false);
  const { data: owner } = useQuery({
    queryKey: ["character-image-owner", name],
    queryFn: () => fetchOwnership(name),
    staleTime: 60_000,
  });

  const pick = (next: ImageKind) => {
    setKind(next);
    inputRef.current?.click();
  };

  const upload = async (file: File) => {
    setBusy(true);
    try {
      const form = new FormData();
      form.append("kind", kind);
      form.append("file", file);
      const response = await fetch(
        `/api/character/${encodeURIComponent(name)}/image`,
        {
          method: "POST",
          body: form,
        },
      );
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error(t(`errors.${body.error ?? "failed"}`));
        return;
      }
      toast.success(t("saved"));
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const report = async () => {
    if (!reportTargetId) return;
    const response = await fetch(
      `/api/character-image/${reportTargetId}/report`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      },
    );
    toast[response.ok ? "success" : "error"](
      response.ok ? t("reported") : t("errors.failed"),
    );
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-hidden="true"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void upload(file);
        }}
      />
      {owner && (
        <>
          <Button
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() => pick("banner")}
          >
            {hasBanner ? t("changeBanner") : t("addBanner")}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() => pick("avatar")}
          >
            {hasAvatar ? t("changeAvatar") : t("addAvatar")}
          </Button>
          <p className="basis-full font-mono text-[11px] text-ink-3">
            {t("terms")}
          </p>
        </>
      )}
      {!owner && canReport && reportTargetId && (
        <button
          type="button"
          onClick={report}
          className="font-mono text-[11px] text-ink-3 underline underline-offset-4 hover:text-ink"
        >
          {t("report")}
        </button>
      )}
    </div>
  );
}
