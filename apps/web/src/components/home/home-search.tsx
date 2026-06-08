"use client";

import { searchBarSchema } from "@/app/schemas/search-bar";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, SearchIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { GlowCard } from "@/components/shared/glow-card";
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
    <GlowCard className="p-6 md:p-8 rounded-[2.5rem] border border-border/60 bg-card/30 backdrop-blur-md">
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4 relative z-10"
        >
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem className="space-y-4">
                <FormLabel className="text-xl font-heading font-bold ml-2 text-foreground/90">
                  {t("form.name.label") || "Search Character"}
                </FormLabel>
                <div className="flex gap-3 relative">
                  <FormControl>
                    <Input
                      className="h-16 px-8 rounded-full border border-border bg-background/40 focus:bg-background/80 focus:border-primary/50 focus:ring-primary/20 text-xl transition-all duration-300 placeholder:text-muted-foreground/50 shadow-inner"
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
                    className="h-16 w-16 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 hover:scale-105 hover:glow-primary shadow-soft-primary transition-all duration-300 absolute right-0 top-0 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  >
                    {isSearching ? (
                      <Loader2 className="w-7 h-7 animate-spin" />
                    ) : (
                      <SearchIcon className="w-7 h-7" />
                    )}
                  </Button>
                </div>
                <FormMessage className="ml-4 font-medium text-destructive" />
              </FormItem>
            )}
          />
        </form>
      </Form>
    </GlowCard>
  );
}
