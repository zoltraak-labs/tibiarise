import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { moderateImageAction } from "@/app/actions/admin-images";
import { getAdminEmail } from "@/lib/admin";
import { listModerationQueue } from "@/services/character-images/moderation";

export const metadata: Metadata = {
  title: "Image moderation · tibiarise",
  robots: { index: false, follow: false },
};

const BUTTON =
  "h-9 cursor-pointer rounded-full bg-paper-3 px-4 text-[13px] text-ink hover:bg-paper-4";

/**
 * Internal moderation queue, English only. Everyone outside ADMIN_EMAILS
 * gets a 404, so the page doesn't reveal that it exists.
 */
export default async function AdminImagesPage() {
  if (!(await getAdminEmail())) notFound();
  const images = await listModerationQueue();

  return (
    <div className="mx-auto flex w-full max-w-[1000px] flex-col gap-4 px-4 pb-16 sm:px-8">
      <h1 className="pt-4 text-[24px] font-semibold text-ink">
        Image moderation
      </h1>
      {images.length === 0 && (
        <p className="text-[14px] text-ink-2">No reported or hidden images.</p>
      )}
      <ul className="flex flex-col gap-3">
        {images.map((image) => (
          <li
            key={image.id}
            className="flex flex-wrap items-start gap-4 rounded-2xl bg-paper-2 p-4"
          >
            {/* biome-ignore lint/performance/noImgElement: served by the admin route, any origin */}
            <img
              src={image.previewUrl}
              alt=""
              className="h-24 w-24 rounded-xl object-cover"
            />
            <div className="flex min-w-[200px] flex-1 flex-col gap-1 text-[14px] text-ink">
              <span className="font-semibold">
                {image.characterName} · {image.kind}
              </span>
              <span>
                Status: {image.status} · Reports: {image.reportCount}
                {image.moderatedAt
                  ? ` · Last decision ${image.moderatedAt.toISOString()}`
                  : ""}
              </span>
              {image.reports.map((report, index) => (
                <span key={index} className="text-[13px] text-ink-2">
                  {report.createdAt.toISOString()}:{" "}
                  {report.reason || "(no reason)"}
                </span>
              ))}
            </div>
            <form action={moderateImageAction} className="flex gap-2">
              <input type="hidden" name="id" value={image.id} />
              {image.status === "visible" ? (
                <button
                  type="submit"
                  name="action"
                  value="hide"
                  className={BUTTON}
                >
                  Hide
                </button>
              ) : (
                <button
                  type="submit"
                  name="action"
                  value="restore"
                  className={BUTTON}
                >
                  Restore
                </button>
              )}
              <button
                type="submit"
                name="action"
                value="delete"
                className={BUTTON}
              >
                Delete
              </button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
