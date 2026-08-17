"use client";

import {
  DiscordLogo,
  EnvelopeSimple,
  GoogleLogo,
  LockKey,
} from "@phosphor-icons/react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Input,
} from "@tibiarise/ui";
import { signIn } from "next-auth/react";
import { useTranslations } from "next-intl";
import { type FormEvent, type ReactNode, useState, useTransition } from "react";
import { registerWithPasswordAction } from "@/app/actions/auth.action";

interface LoginDialogProps {
  children: ReactNode;
  onOpenChange?: (open: boolean) => void;
}

export function LoginDialog({ children, onOpenChange }: LoginDialogProps) {
  const t = useTranslations("AuthDialog");
  const [open, setOpen] = useState(false);
  const [isRegistration, setIsRegistration] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    onOpenChange?.(nextOpen);
    if (!nextOpen) setError(null);
  }

  async function completePasswordSignIn(email: string, password: string) {
    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    if (!result?.ok) {
      setError(t("invalidCredentials"));
      return;
    }

    window.location.assign(result.url ?? window.location.href);
  }

  function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "");
    const password = String(formData.get("password") ?? "");

    setError(null);
    startTransition(async () => {
      if (isRegistration) {
        const result = await registerWithPasswordAction({ email, password });
        if (result.error) {
          setError(result.error);
          return;
        }
      }
      await completePasswordSignIn(email, password);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>
            {isRegistration ? t("createTitle") : t("title")}
          </DialogTitle>
          <DialogDescription>
            {isRegistration ? t("createDescription") : t("description")}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-2">
          <Button
            type="button"
            variant="outline"
            className="w-full gap-2"
            onClick={() => signIn("google")}
          >
            <GoogleLogo size={18} weight="fill" />
            {t("google")}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="w-full gap-2"
            onClick={() => signIn("discord")}
          >
            <DiscordLogo size={18} weight="fill" />
            {t("discord")}
          </Button>
          <p className="relative text-center text-xs text-muted-foreground before:absolute before:left-0 before:top-1/2 before:h-px before:w-[calc(50%-1rem)] before:bg-border after:absolute after:right-0 after:top-1/2 after:h-px after:w-[calc(50%-1rem)] after:bg-border">
            {t("or")}
          </p>
        </div>

        <form className="grid gap-3" onSubmit={handlePasswordSubmit}>
          <Input
            name="email"
            type="email"
            autoComplete="email"
            label={t("email")}
            placeholder="you@example.com"
            required
            disabled={isPending}
          />
          <Input
            name="password"
            type="password"
            autoComplete={isRegistration ? "new-password" : "current-password"}
            label={t("password")}
            minLength={8}
            required
            disabled={isPending}
          />
          {error && <p className="text-xs text-destructive">{error}</p>}
          <Button type="submit" className="w-full gap-2" disabled={isPending}>
            {isRegistration ? (
              <EnvelopeSimple size={18} />
            ) : (
              <LockKey size={18} />
            )}
            {isPending
              ? t("working")
              : isRegistration
                ? t("createAccount")
                : t("passwordSignIn")}
          </Button>
        </form>

        <Button
          type="button"
          variant="ghost"
          className="-mt-2 w-full text-xs"
          disabled={isPending}
          onClick={() => {
            setError(null);
            setIsRegistration((current) => !current);
          }}
        >
          {isRegistration ? t("haveAccount") : t("needAccount")}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
