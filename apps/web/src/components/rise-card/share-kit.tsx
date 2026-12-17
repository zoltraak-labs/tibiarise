"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { riseCardSlug } from "@/domains/rise-card";
import { type ShareSurface, track } from "@/lib/analytics";

/**
 * URLs for every RiseCard asset of a character. With an empty origin they
 * are site-relative, which renders the same on the server and the client.
 */
export function riseCardUrls(origin: string, name: string, locale: string) {
  const slug = riseCardSlug(name);
  const query = `locale=${locale}`;
  return {
    page: `${origin}/${locale}/card/${slug}`,
    card: `${origin}/api/og/card/${slug}.png?${query}`,
    recap: `${origin}/api/og/recap/${slug}.png?${query}`,
    banner: `${origin}/api/og/signature/${slug}.png?${query}`,
    forum: `${origin}/api/og/signature/${slug}.png?size=forum&${query}`,
  };
}

/** Relative URLs become absolute at the moment they leave the page. */
function absolute(url: string): string {
  return new URL(url, window.location.href).toString();
}

async function copy(text: string, done: string, failed: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
  } catch {
    toast.error(failed);
  }
}

const BUTTON =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-[14px] transition-colors";
export const PRIMARY_BUTTON = `${BUTTON} bg-brand font-semibold text-[#0d0e10] hover:opacity-90`;
export const SECONDARY_BUTTON = `${BUTTON} bg-paper-3 text-ink hover:bg-paper-4`;

export type ShareOutcome = "shared" | "copied" | "cancelled" | "failed";

/**
 * Sends the PNG itself where the browser can (phones), so it lands in
 * WhatsApp or Instagram as a picture; otherwise the link, or the clipboard.
 */
export async function shareImage({
  image,
  pageUrl,
  fileName,
  title,
}: {
  image: string | Blob;
  pageUrl: string;
  fileName: string;
  title: string;
}): Promise<ShareOutcome> {
  try {
    const url = absolute(pageUrl);
    const blob =
      typeof image === "string"
        ? await fetch(image).then((response) => response.blob())
        : image;
    const file = new File([blob], fileName, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title, url });
      return "shared";
    }
    if (navigator.share) {
      await navigator.share({ title, url });
      return "shared";
    }
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch (error) {
    // Closing the share sheet is not a failure.
    return (error as Error)?.name === "AbortError" ? "cancelled" : "failed";
  }
}

/** Download, share and copy for one image. */
export function ImageActions({
  imageUrl,
  pageUrl,
  fileName,
  title,
  surface = "rise_card",
}: {
  imageUrl: string;
  pageUrl: string;
  fileName: string;
  title: string;
  surface?: ShareSurface;
}) {
  const t = useTranslations("RiseCardPage.actions");
  const [sharing, setSharing] = useState(false);

  const share = async () => {
    setSharing(true);
    const outcome = await shareImage({
      image: imageUrl,
      pageUrl,
      fileName,
      title,
    });
    setSharing(false);
    if (outcome !== "cancelled") {
      track("share_action", { surface, action: "share", outcome });
    }
    if (outcome === "copied") toast.success(t("linkCopied"));
    if (outcome === "failed") toast.error(t("shareFailed"));
  };

  return (
    <div className="flex flex-wrap gap-2">
      <a
        href={imageUrl}
        download={fileName}
        onClick={() => track("share_action", { surface, action: "download" })}
        className={PRIMARY_BUTTON}
      >
        {t("download")}
      </a>
      <button
        type="button"
        onClick={() => void share()}
        disabled={sharing}
        className={SECONDARY_BUTTON}
      >
        {t("share")}
      </button>
      <button
        type="button"
        onClick={() => {
          track("share_action", { surface, action: "copy_link" });
          void copy(absolute(pageUrl), t("linkCopied"), t("copyFailed"));
        }}
        className={SECONDARY_BUTTON}
      >
        {t("copyLink")}
      </button>
    </div>
  );
}

/** Ready-to-paste snippets for forums (BBCode), Discord/GitHub and sites. */
export function EmbedCodes({
  imageUrl,
  linkUrl,
  alt,
}: {
  imageUrl: string;
  linkUrl: string;
  alt: string;
}) {
  const t = useTranslations("RiseCardPage.embed");
  const codes = [
    {
      id: "bbcode",
      label: t("bbcode"),
      code: `[url=${linkUrl}][img]${imageUrl}[/img][/url]`,
    },
    {
      id: "markdown",
      label: t("markdown"),
      code: `[![${alt}](${imageUrl})](${linkUrl})`,
    },
    {
      id: "html",
      label: t("html"),
      code: `<a href="${linkUrl}"><img src="${imageUrl}" alt="${alt}"></a>`,
    },
    { id: "url", label: t("url"), code: imageUrl },
  ];

  return (
    <dl className="grid gap-3">
      {codes.map((entry) => (
        <div key={entry.id} className="grid gap-1.5">
          <dt className="text-[12px] uppercase tracking-[0.08em] text-ink-3">
            {entry.label}
          </dt>
          <dd className="m-0 flex min-w-0 items-center gap-2">
            <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-xl bg-paper-3 px-3 py-2.5 font-mono text-[12px] text-ink">
              {entry.code}
            </code>
            <button
              type="button"
              onClick={() => {
                track("share_action", {
                  surface: "rise_card",
                  action: "copy_embed",
                });
                void copy(entry.code, t("copied"), t("copyFailed"));
              }}
              className={SECONDARY_BUTTON}
            >
              {t("copy")}
            </button>
          </dd>
        </div>
      ))}
    </dl>
  );
}
