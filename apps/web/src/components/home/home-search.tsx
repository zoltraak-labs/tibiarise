"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleNotch, MagnifyingGlass } from "@phosphor-icons/react";
import {
  Button,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
} from "@tibiarise/ui";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { searchBarSchema } from "@/app/schemas/search-bar";
import { usePathname, useRouter } from "@/i18n/routing";
import { stripLoginRequiredParam } from "@/lib/safe-redirect";

const formSchema = searchBarSchema;

export function HomeSearch({ locale }: { locale: string }) {
  const t = useTranslations("Homepage");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    if (searchParams.get("loginRequired") === "true") {
      toast.error(
        t("redirects.loginRequired") ||
          "Authentication required. Please log in.",
      );
      // Clear only the login notice flag; the preserved callbackUrl stays in
      // the URL so the login button can return the user to their intent.
      router.replace(
        `${pathname}${stripLoginRequiredParam(searchParams.toString())}`,
      );
    }
  }, [searchParams, t, router, pathname]);
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
    },
  });

  const onSubmit = (data: any) => {
    setIsSearching(true);
    router.push(`/character/${data.name}`);
  };

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-2 relative z-10"
      >
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem className="space-y-0">
              <FormLabel className="sr-only">{t("form.name.label")}</FormLabel>
              <div className="relative flex items-center rounded-lg border border-border/80 bg-card p-1 focus-within:border-primary/60 focus-within:ring-3 focus-within:ring-primary/15 transition-[border-color,box-shadow] duration-200">
                <FormControl>
                  <Input
                    className="h-12 min-h-0 border-0 bg-transparent pl-4 pr-14 text-base sm:text-[14px] placeholder:text-ink-3 focus:border-transparent focus:ring-0"
                    placeholder={t("form.name.placeholder") || "Ex: Kharsek"}
                    {...field}
                  />
                </FormControl>
                <Button
                  type="submit"
                  size="icon"
                  disabled={isSearching}
                  aria-label={t("form.submit.label")}
                  className="absolute right-1 size-11 min-h-0 rounded-md bg-foreground text-background hover:bg-foreground/90 transition-colors"
                >
                  {isSearching ? (
                    <CircleNotch className="w-4 h-4 animate-spin" />
                  ) : (
                    <MagnifyingGlass className="w-4 h-4" weight="bold" />
                  )}
                </Button>
              </div>
              <FormMessage className="ml-4 pt-2 font-medium text-destructive" />
            </FormItem>
          )}
        />
      </form>
    </Form>
  );
}
