"use client";

import { Skeleton } from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link } from "@/i18n/routing";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { riseCardUrls, SECONDARY_BUTTON } from "./share-kit";

type Asset = {
  id: "card" | "banner" | "forum" | "recap";
  width: number;
  height: number;
};

const ASSETS: Asset[] = [
  { id: "card", width: 1080, height: 1350 },
  { id: "banner", width: 1200, height: 300 },
  { id: "forum", width: 468, height: 60 },
  { id: "recap", width: 1080, height: 1920 },
];

/**
 * Stream kit: the RiseCard images a streamer drops into OBS as an Image
 * source, a Twitch panel or a Discord post. Each image redraws from the
 * latest snapshot, so the copied URL never goes stale.
 */
export function StreamKit({ name }: { name: string }) {
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  const t = useTranslations("Dashboard.Overlay.kit");
  const locale = useLocale();
  // Read after mount so the server and first client render agree.
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const urls = riseCardUrls(origin, name, locale);

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("copied"));
    } catch {
      toast.error(t("copyFailed"));
    }
  };

  return (
    <section
      data-reveal=""
      aria-labelledby="stream-kit"
      className="flex flex-col gap-5 rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2
            id="stream-kit"
            className="font-display text-[24px] font-semibold tracking-[-0.015em] text-ink"
            style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
          >
            {t("title")}
          </h2>
          <p className="max-w-[62ch] text-[14px] text-ink-3">{t("intro")}</p>
        </div>
        <Link
          href={`/card/${encodeURIComponent(name)}`}
          className={SECONDARY_BUTTON}
        >
          {t("openCard")}
        </Link>
      </div>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4">
        {ASSETS.map((asset) => {
          const url = urls[asset.id];
          return (
            <li
              key={asset.id}
              className="flex min-w-0 flex-col gap-3 rounded-[22px] bg-paper-3 p-4"
            >
              <div
                aria-busy={!loaded[asset.id]}
                className="relative flex h-[150px] items-center justify-center overflow-hidden rounded-[14px] bg-[#0b0c11] p-2"
              >
                {!loaded[asset.id] && (
                  <Skeleton className="absolute inset-2 rounded-[10px]" />
                )}
                {origin && (
                  // biome-ignore lint/performance/noImgElement: server-rendered PNG previews
                  <img
                    src={url}
                    alt={t(`assets.${asset.id}.name`)}
                    width={asset.width}
                    height={asset.height}
                    loading="lazy"
                    onLoad={() =>
                      setLoaded((prev) => ({ ...prev, [asset.id]: true }))
                    }
                    onError={() =>
                      setLoaded((prev) => ({ ...prev, [asset.id]: true }))
                    }
                    className={cn(
                      "h-auto max-h-full w-auto max-w-full transition-opacity",
                      loaded[asset.id] ? "opacity-100" : "opacity-0",
                    )}
                  />
                )}
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[14px] font-semibold text-ink">
                  {t(`assets.${asset.id}.name`)}
                </span>
                <span className="text-[12px] text-ink-3">
                  {asset.width}×{asset.height} · {t(`assets.${asset.id}.use`)}
                </span>
              </div>
              <div className="mt-auto flex flex-wrap gap-2">
                <a
                  href={url}
                  download={`${asset.id}-${name}.png`}
                  onClick={() =>
                    track("stream_kit_asset_used", {
                      asset: asset.id,
                      action: "download",
                    })
                  }
                  className={SECONDARY_BUTTON}
                >
                  {t("download")}
                </a>
                <button
                  type="button"
                  onClick={() => {
                    track("stream_kit_asset_used", {
                      asset: asset.id,
                      action: "copy",
                    });
                    void copy(url);
                  }}
                  disabled={!origin}
                  className={SECONDARY_BUTTON}
                >
                  {t("copyUrl")}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-[12px] text-ink-3">{t("hint")}</p>
    </section>
  );
}
