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
import { getCookie } from "cookies-next/client";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";

const formSchema = searchBarSchema;

export const Search = () => {
  const locale = getCookie("NEXT_LOCALE") || "en";
  const t = useTranslations("CharacterPage");
  const router = useRouter();
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "" },
  });

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    router.push(`/${locale}/character/${data.name}`);
  };

  return (
    <div className="bg-muted/30 border-b border-border/50 px-8 py-4 flex flex-col items-center gap-2.5">
      <div className="font-mono text-[10px] tracking-[0.12em] uppercase text-sage font-medium">
        {t("searchAnother.label")}
      </div>
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="w-full max-w-[480px]"
        >
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <div className="flex bg-card border border-border/70 rounded-[var(--radius-sm)] overflow-hidden focus-within:border-sage/50 focus-within:ring-2 focus-within:ring-sage/10 transition-all">
                    <Input
                      placeholder={t("searchAnother.placeholder")}
                      className="flex-1 border-none bg-transparent h-10 px-4 text-[13px] text-foreground placeholder:text-muted-foreground/60 focus-visible:ring-0 rounded-none"
                      {...field}
                    />
                    <Button
                      type="submit"
                      aria-label="Search"
                      className="rounded-none bg-foreground text-background hover:bg-foreground/90 transition-colors"
                    >
                      <MagnifyingGlassIcon size={16} weight="bold" />
                    </Button>
                  </div>
                </FormControl>
                <FormMessage className="mt-1 text-[11px] text-center" />
              </FormItem>
            )}
          />
        </form>
      </Form>
    </div>
  );
};
