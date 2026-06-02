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
import { getCookie } from "cookies-next/client";
import { SearchIcon } from "lucide-react";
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
    defaultValues: {
      name: "",
    },
  });

  const onSubmit = (data: any) => {
    router.push(`/${locale}/character/${data.name}`);
  };
  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex items-end gap-3 pb-8 mt-8 max-w-2xl mx-auto"
      >
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <div className="w-full">
              <FormItem>
                <FormLabel className="text-foreground/75 dark:text-primary/90 font-bold uppercase tracking-wider text-xs ml-1 transition-colors duration-300">
                  {t("searchAnother.label")}
                </FormLabel>
                <FormControl>
                  <Input
                    placeholder={t("searchAnother.placeholder")}
                    className="h-12 rounded-full border-2 border-border dark:border-white/10 bg-card dark:bg-card/90 hover:border-primary/50 dark:hover:border-primary/50 focus:border-primary dark:focus:border-primary focus:bg-card dark:focus:bg-card text-foreground transition-all duration-300 shadow-md focus:ring-4 focus:ring-primary/10 dark:focus:ring-primary/20 placeholder:text-muted-foreground/60 dark:placeholder:text-muted-foreground/50 pl-5"
                    {...field}
                  />
                </FormControl>
                <FormMessage className="ml-2" />
              </FormItem>
            </div>
          )}
        />
        <Button
          type="submit"
          aria-label="Search"
          className="w-16 h-12 bg-primary text-primary-foreground hover:bg-primary/90 hover:scale-105 shadow-soft-primary hover:glow-primary rounded-full transition-all duration-300"
        >
          <SearchIcon width={20} height={20} />
        </Button>
      </form>
    </Form>
  );
};
