"use server";

import { revalidatePath } from "next/cache";
import { getAdminEmail } from "@/lib/admin";
import { runModerationAction } from "@/services/character-images/moderation-action";

/** Form action for the moderation page. Admins only (ADMIN_EMAILS). */
export async function moderateImageAction(formData: FormData): Promise<void> {
  const admin = await getAdminEmail();
  if (!admin) throw new Error("Unauthorized");

  const id = formData.get("id");
  const action = formData.get("action");
  if (typeof id !== "string" || typeof action !== "string") return;

  const result = await runModerationAction(id, action);
  console.info(
    JSON.stringify({ event: "image_moderation", admin, id, action, result }),
  );
  revalidatePath("/[locale]/(private)/dashboard/admin/images", "page");
}
