"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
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
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { searchBarSchema } from "@/app/schemas/search-bar";
import { useRouter } from "@/i18n/routing";

const formSchema = searchBarSchema;

export const Search = () => {
  const t = useTranslations("CharacterPage");
  const router = useRouter();
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "" },
  });

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    router.push(`/character/${data.name}`);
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
                <FormLabel className="sr-only">
                  {t("searchAnother.label")}
                </FormLabel>
                <div className="flex bg-card border border-border/70 rounded-lg overflow-hidden focus-within:border-sage/50 focus-within:ring-2 focus-within:ring-sage/10 transition-[border-color,box-shadow]">
                  <FormControl>
                    <Input
                      placeholder={t("searchAnother.placeholder")}
                      className="flex-1 min-w-0 border-none bg-transparent h-11 min-h-0 px-4 pr-12 text-base sm:text-[13px] text-foreground placeholder:text-ink-3 focus:ring-0 rounded-none"
                      {...field}
                    />
                  </FormControl>
                  <Button
                    type="submit"
                    aria-label={t("searchAnother.label")}
                    className="min-h-0 h-11 w-11 rounded-none bg-foreground text-background hover:bg-foreground/90 transition-colors"
                  >
                    <MagnifyingGlassIcon size={16} weight="bold" />
                  </Button>
                </div>
                <FormMessage className="mt-1 text-[11px] text-center" />
              </FormItem>
            )}
          />
        </form>
      </Form>
    </div>
  );
};
