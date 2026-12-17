"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { shareImage } from "@/components/rise-card/share-kit";
import type { StoryCard } from "@/domains/retrospectibia";
import { track } from "@/lib/analytics";
import { retrospectibiaUrls, storyVersion } from "@/lib/retrospectibia-urls";

const BUTTON =
  "inline-flex min-h-11 items-center justify-center rounded-full px-5 text-[15px] font-semibold transition-transform active:scale-95 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d0e10]";

/**
 * Share row of the summary. The messages are inline because toasts render
 * under the story's modal dialog.
 */
export function StoryShare({
  name,
  cards,
}: {
  name: string;
  cards: StoryCard[];
}) {
  const t = useTranslations("Retrospectibia.share");
  const locale = useLocale();
  const urls = retrospectibiaUrls(name, locale, storyVersion(cards));
  const fileName = `retrospectibia-2026-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
  const image = useRef<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  // Safari only opens the share sheet right after a tap, with no wait for a
  // download in between, so the image is fetched before the tap.
  useEffect(() => {
    const controller = new AbortController();
    fetch(urls.story, { signal: controller.signal })
      .then((response) => (response.ok ? response.blob() : null))
      .then((blob) => {
        image.current = blob;
      })
      .catch(() => {});
    return () => controller.abort();
  }, [urls.story]);

  const share = async () => {
    setBusy(true);
    setMessage("");
    const outcome = await shareImage({
      image: image.current ?? urls.story,
      pageUrl: urls.page,
      fileName,
      title: t("title", { name }),
    });
    setBusy(false);
    if (outcome !== "cancelled") {
      track("share_action", {
        surface: "retrospectibia",
        action: "share",
        outcome,
      });
    }
    if (outcome === "copied") setMessage(t("copied"));
    if (outcome === "failed") setMessage(t("failed"));
  };

  const copyLink = async () => {
    track("share_action", { surface: "retrospectibia", action: "copy_link" });
    try {
      await navigator.clipboard.writeText(
        new URL(urls.page, window.location.href).toString(),
      );
      setMessage(t("copied"));
    } catch {
      setMessage(t("failed"));
    }
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={() => void share()}
          disabled={busy}
          className={`${BUTTON} bg-[#0d0e10] text-[#f2f2ef]`}
        >
          {busy ? t("preparing") : t("share")}
        </button>
        <a
          href={urls.story}
          download={fileName}
          onClick={() =>
            track("share_action", {
              surface: "retrospectibia",
              action: "download",
            })
          }
          className={`${BUTTON} bg-[#f2f2ef] text-[#0d0e10]`}
        >
          {t("download")}
        </a>
        <button
          type="button"
          onClick={() => void copyLink()}
          className={`${BUTTON} border-2 border-[#0d0e10]`}
        >
          {t("copyLink")}
        </button>
      </div>
      <p role="status" className="min-h-5 text-[13px] font-medium">
        {message || t("note")}
      </p>
    </div>
  );
}
