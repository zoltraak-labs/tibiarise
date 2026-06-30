"use client";

import { searchBarSchema } from "@/app/schemas/search-bar";
import { Button } from "@tibiarise/ui";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@tibiarise/ui";
import { Input } from "@tibiarise/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleNotch, MagnifyingGlass } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useRouter } from "@/i18n/routing";
import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";

const formSchema = searchBarSchema;

export function HomeSearch({ locale }: { locale: string }) {
  const t = useTranslations("Homepage");
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    if (searchParams.get("loginRequired") === "true") {
      toast.error(t("redirects.loginRequired") || "Authentication required. Please log in.");
      // Clean query params so toast doesn't trigger again on reload
      router.replace("/");
    }
  }, [searchParams, t, router]);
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
              <div className="flex gap-3 relative">
                <FormControl>
                  <Input
                    className="h-12 px-4 rounded-[var(--radius-sm)] border border-border/80 bg-card focus:border-primary/60 focus:ring-primary/15 text-[14px] transition-colors placeholder:text-muted-foreground/40"
                    placeholder={
                      t("form.name.placeholder") || "Ex: Kharsek"
                    }
                    {...field}
                  />
                </FormControl>
                <Button
                  type="submit"
                  size="icon"
                  disabled={isSearching}
                  aria-label="Search character"
                  className="h-12 w-12 rounded-[var(--radius-sm)] bg-foreground text-background hover:bg-foreground/90 transition-colors absolute right-0 top-0"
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
