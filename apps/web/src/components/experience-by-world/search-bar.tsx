"use client";
import { ByWorldFilter } from "@/models/experience-by-world.model";
import { useGetWorlds } from "@/queries/worlds.queries";
import { zodResolver } from "@hookform/resolvers/zod";
import { getCookie } from "cookies-next/client";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@tibiarise/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@tibiarise/ui";
import { Button } from "@tibiarise/ui";
import { MagnifyingGlass } from "@phosphor-icons/react";

const formSchema = z.object({
  name: z.string().min(2),
  filter: z.enum(["DAY", "WEEK", "MONTH"]),
});

export const SearchBarExperienceByWorld = () => {
  const locale = getCookie("NEXT_LOCALE") || "en";
  const t = useTranslations("ExperienceByWorldPage");
  const router = useRouter();
  const searchParams = useSearchParams();
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: searchParams.get("world") || "",
      filter: "DAY",
    },
  });

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    router.push(`/${locale}/world?world=${data.name}&filter=${ByWorldFilter[data.filter]}`);
  };

  const { data, isLoading } = useGetWorlds();

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-wrap items-end gap-3">
        {/* World select */}
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem className="flex flex-col gap-1.5 min-w-[200px]">
              <FormLabel className="font-mono text-[9px] tracking-[0.1em] uppercase text-muted-foreground">
                {t("form.world.label")}
              </FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger className="h-9 text-[13px] bg-card border-border/70 rounded-[var(--radius-sm)] focus:ring-sage/20 focus:border-sage/50">
                    <SelectValue placeholder="Select World" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent className="max-h-[300px]">
                  {isLoading ? (
                    <SelectItem value="loading" disabled>Loading…</SelectItem>
                  ) : (
                    data?.worlds.map((w) => (
                      <SelectItem key={w} value={w}>{w}</SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Period select */}
        <FormField
          control={form.control}
          name="filter"
          render={({ field }) => (
            <FormItem className="flex flex-col gap-1.5 min-w-[160px]">
              <FormLabel className="font-mono text-[9px] tracking-[0.1em] uppercase text-muted-foreground">
                {t("form.filter.label")}
              </FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger className="h-9 text-[13px] bg-card border-border/70 rounded-[var(--radius-sm)] focus:ring-sage/20 focus:border-sage/50">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="DAY">{t("form.filter.options.yesterday")}</SelectItem>
                  <SelectItem value="WEEK">{t("form.filter.options.week")}</SelectItem>
                  <SelectItem value="MONTH">{t("form.filter.options.month")}</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button
          type="submit"
          size="icon"
          className="h-9 w-9 rounded-[var(--radius-sm)] bg-foreground text-background hover:bg-foreground/90 transition-colors shrink-0"
          aria-label={t("form.submit.label")}
        >
          <MagnifyingGlass size={14} weight="bold" />
        </Button>
      </form>
    </Form>
  );
};
