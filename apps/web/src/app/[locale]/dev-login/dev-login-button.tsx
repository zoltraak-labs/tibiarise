"use client";

import { signIn } from "next-auth/react";

export function DevLoginButton({ callbackUrl }: { callbackUrl: string }) {
  return (
    <button
      type="button"
      onClick={() => signIn("dev-login", { callbackUrl })}
      className="h-11 rounded-full bg-brand px-6 text-[14px] font-medium text-[#0d0e10]"
    >
      Entrar como dev.local
    </button>
  );
}
