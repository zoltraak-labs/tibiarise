import { auth } from "@/auth";

/** Lowercased emails listed in ADMIN_EMAILS (comma-separated). */
function adminEmails(): Set<string> {
  return new Set(
    (process.env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function isAdminEmail(email: string | null | undefined): boolean {
  return Boolean(email) && adminEmails().has(String(email).toLowerCase());
}

/** The signed-in admin's email, or null for everyone else. Server-side only. */
export async function getAdminEmail(): Promise<string | null> {
  const session = await auth();
  const email = session?.user?.email;
  return isAdminEmail(email) ? (email ?? null) : null;
}
