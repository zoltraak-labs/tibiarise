import { notFound } from "next/navigation";
import { DevLoginButton } from "./dev-login-button";

/** Development only: sign in as the seeded local test user. Not rendered in production. */
export default function DevLoginPage() {
  if (process.env.NODE_ENV !== "development") notFound();

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 px-6 py-24 text-ink">
      <h1 className="font-display text-[32px] font-medium">
        Login de desenvolvimento
      </h1>
      <p className="text-[14px] text-ink-2">
        Entra com o usuário de teste local. Esta página só existe com
        NODE_ENV=development.
      </p>
      <DevLoginButton callbackUrl="/pt/dashboard/party" />
    </main>
  );
}
