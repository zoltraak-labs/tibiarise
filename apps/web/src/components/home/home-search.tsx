"use client";

import { searchBarSchema } from "@/app/schemas/search-bar";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleNotch, MagnifyingGlass } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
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
      router.replace(`/${locale}`);
    }
  }, [searchParams, t, router, locale]);
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
    },
  });

  const onSubmit = (data: any) => {
    setIsSearching(true);
    router.push(`/${locale}/character/${data.name}`);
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
                    className="h-16 px-8 rounded-full border border-border/60 bg-card/60 dark:bg-card/40 backdrop-blur-md focus:bg-background/90 focus:border-primary/50 focus:ring-primary/20 text-xl transition-all duration-300 placeholder:text-muted-foreground/40 shadow-soft"
                    placeholder={
                      t("form.name.placeholder") || "Character Name"
                    }
                    {...field}
                  />
                </FormControl>
                <Button
                  type="submit"
                  size="icon"
                  disabled={isSearching}
                  aria-label="Search character"
                  className="h-16 w-16 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 hover:scale-105 shadow-soft-primary transition-all duration-200 active:scale-95 absolute right-0 top-0 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  {isSearching ? (
                    <CircleNotch className="w-7 h-7 animate-spin" />
                  ) : (
                    <MagnifyingGlass className="w-7 h-7" weight="bold" />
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
