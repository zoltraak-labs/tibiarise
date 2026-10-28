"use client";

import { CameraIcon, ImageIcon, TrashIcon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  useCharacterImageUpload,
  useImageDrop,
} from "./character-image-upload";

const CHECK = "M2.5 6.2 5 8.5l4.5-5";

function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="size-5 animate-spin rounded-full border-2 border-white/40 border-t-white"
    />
  );
}

const OVER_BANNER =
  "press inline-flex h-[34px] items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] disabled:opacity-60";

/**
 * Top of the header. With a banner: the image, the "Perfil verificado"
 * seal and, for the owner, change and remove. Without one: an add strip the
 * owner can click or drop a file on. Visitors see nothing in that case.
 */
export function BannerSlot({
  bannerUrl,
  verified,
}: {
  bannerUrl: string | null;
  verified: boolean;
}) {
  const t = useTranslations("CharacterPage");
  const ctx = useCharacterImageUpload();
  const { over, handlers } = useImageDrop("banner");
  const shown = ctx?.preview.banner ?? bannerUrl;
  const busy = ctx?.busy === "banner";

  if (!shown) {
    if (!ctx?.owner) return null;
    return (
      <div className="relative px-4 pt-4 sm:px-5 sm:pt-5">
        <button
          type="button"
          onClick={() => ctx.pick("banner")}
          {...handlers}
          className={cn(
            "press flex h-24 w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-[22px] border-[1.5px] border-dashed text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] sm:h-28",
            over
              ? "border-brand bg-brand-tint text-brand-text"
              : "border-ink-4 text-ink-2 hover:border-ink-3 hover:bg-paper-3",
          )}
        >
          <span className="inline-flex items-center gap-2 text-[14px] font-medium text-ink">
            <ImageIcon aria-hidden="true" className="size-4" />
            {t("images.addBanner")}
          </span>
          <span className="text-[12px]">{t("images.bannerHint")}</span>
        </button>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative h-40 sm:h-60",
        over && "ring-4 ring-brand ring-inset",
      )}
      {...handlers}
    >
      {/* biome-ignore lint/performance/noImgElement: user banners come from a dynamic origin */}
      <img src={shown} alt="" className="h-full w-full object-cover" />
      {busy && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/35">
          <Spinner />
          <span className="sr-only">{t("images.uploading")}</span>
        </div>
      )}
      <div className="absolute top-4 right-4 flex flex-wrap justify-end gap-2">
        {verified && (
          <span className="inline-flex h-[34px] items-center gap-1.5 rounded-full bg-[rgba(13,14,16,0.7)] px-3.5 text-[13px] text-[#F2F2EF]">
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d={CHECK} />
            </svg>
            {t("header.verifiedProfile")}
          </span>
        )}
        {ctx?.owner && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => ctx.pick("banner")}
              className={cn(
                OVER_BANNER,
                "bg-[rgba(242,242,239,0.92)] text-[#15161A]",
              )}
            >
              <ImageIcon aria-hidden="true" className="size-4" />
              {t("images.changeBanner")}
            </button>
            {bannerUrl && (
              <button
                type="button"
                disabled={busy}
                onClick={() => ctx.remove("banner")}
                aria-label={t("images.removeBanner")}
                title={t("images.removeBanner")}
                className={cn(
                  OVER_BANNER,
                  "w-[34px] justify-center bg-[rgba(13,14,16,0.7)] px-0 text-[#F2F2EF]",
                )}
              >
                <TrashIcon aria-hidden="true" className="size-4" />
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/**
 * The photo inside the frame, with the owner's camera button. Wraps the
 * frame so a file dropped on the avatar uploads it too.
 */
export function AvatarSlot({
  hasAvatar,
  children,
}: {
  hasAvatar: boolean;
  children: React.ReactNode;
}) {
  const t = useTranslations("CharacterPage.images");
  const ctx = useCharacterImageUpload();
  const { over, handlers } = useImageDrop("avatar");
  const busy = ctx?.busy === "avatar";

  return (
    <div
      className={cn(
        "relative rounded-full",
        over && "ring-4 ring-brand ring-offset-4 ring-offset-paper-2",
      )}
      {...handlers}
    >
      {children}
      {busy && (
        <div className="absolute inset-[8%] flex items-center justify-center rounded-full bg-black/40">
          <Spinner />
          <span className="sr-only">{t("uploading")}</span>
        </div>
      )}
      {ctx?.owner && (
        <button
          type="button"
          disabled={busy}
          onClick={() => ctx.pick("avatar")}
          aria-label={hasAvatar ? t("changeAvatar") : t("addAvatar")}
          title={hasAvatar ? t("changeAvatar") : t("addAvatar")}
          className="press absolute right-[4%] bottom-[4%] z-10 inline-flex size-11 cursor-pointer items-center justify-center rounded-full bg-brand text-[#0d0e10] shadow-[0_0_0_4px_var(--paper-2)] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] disabled:opacity-60"
        >
          <CameraIcon aria-hidden="true" weight="bold" className="size-5" />
        </button>
      )}
    </div>
  );
}

/**
 * Footer line under the header: the owner gets the rules and "Remover
 * foto"; visitors get "Denunciar imagem" when there is an image.
 */
export function ImageFooter({
  hasAvatar,
  reportTargetId,
}: {
  hasAvatar: boolean;
  reportTargetId: string | null;
}) {
  const t = useTranslations("CharacterPage.images");
  const ctx = useCharacterImageUpload();
  if (!ctx) return null;

  if (ctx.owner) {
    return (
      <div className="relative flex flex-wrap items-center gap-x-4 gap-y-1 px-6 pb-6 text-[12px] text-ink-2 sm:px-8">
        <span>{t("ownerHint")}</span>
        {hasAvatar && (
          <button
            type="button"
            disabled={ctx.busy === "avatar"}
            onClick={() => ctx.remove("avatar")}
            className="inline-flex min-h-11 items-center text-ink-2 underline underline-offset-4 hover:text-danger disabled:opacity-60"
          >
            {t("removeAvatar")}
          </button>
        )}
        <span className="basis-full">{t("terms")}</span>
      </div>
    );
  }

  if (!reportTargetId) return null;
  return (
    <div className="relative px-6 pb-4 sm:px-8">
      <ReportButton reportTargetId={reportTargetId} />
    </div>
  );
}

function ReportButton({ reportTargetId }: { reportTargetId: string }) {
  const t = useTranslations("CharacterPage.images");
  const report = async () => {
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
    <button
      type="button"
      onClick={report}
      className="inline-flex min-h-11 items-center text-[12px] text-ink-2 underline underline-offset-4 hover:text-ink"
    >
      {t("report")}
    </button>
  );
}
