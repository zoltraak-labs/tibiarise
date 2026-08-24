"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { MagnifyingGlass } from "@phosphor-icons/react";
import {
  Button,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@tibiarise/ui";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useRouter } from "@/i18n/routing";
import { ByWorldFilter } from "@/models/experience-by-world.model";
import { useGetWorlds } from "@/queries/worlds.queries";

const formSchema = z.object({
  name: z.string().min(2),
  filter: z.enum(["DAY", "WEEK", "MONTH"]),
});

const periodFormValue = (period: string | null): "DAY" | "WEEK" | "MONTH" => {
  if (period === "weekly") return "WEEK";
  if (period === "monthly") return "MONTH";
  return "DAY";
};

export const SearchBarExperienceByWorld = () => {
  const t = useTranslations("ExperienceByWorldPage");
  const router = useRouter();
  const searchParams = useSearchParams();
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: searchParams.get("world") || "",
      filter: periodFormValue(searchParams.get("filter")),
    },
  });

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    router.push(
      `/world?world=${encodeURIComponent(data.name)}&filter=${ByWorldFilter[data.filter]}`,
    );
  };

  const { data, isLoading } = useGetWorlds();

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-wrap items-end gap-3"
      >
        {/* World select */}
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem className="flex flex-col gap-1.5 min-w-[200px]">
              <FormLabel className="font-mono text-[9px] tracking-[0.1em] uppercase text-ink-3">
                {t("form.world.label")}
              </FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger className="h-11 sm:h-10 text-base sm:text-[13px] bg-paper-2 border border-border-strong rounded-md text-ink-2">
                    <SelectValue placeholder={t("form.world.placeholder")} />
                  </SelectTrigger>
                </FormControl>
                <SelectContent className="max-h-[300px]">
                  {isLoading ? (
                    <SelectItem value="loading" disabled>
                      Loading…
                    </SelectItem>
                  ) : (
                    data?.worlds.map((w) => (
                      <SelectItem key={w} value={w}>
                        {w}
                      </SelectItem>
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
              <FormLabel className="font-mono text-[9px] tracking-[0.1em] uppercase text-ink-3">
                {t("form.filter.label")}
              </FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger className="h-11 sm:h-10 text-base sm:text-[13px] bg-paper-2 border border-border-strong rounded-md text-ink-2">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="DAY">
                    {t("form.filter.options.yesterday")}
                  </SelectItem>
                  <SelectItem value="WEEK">
                    {t("form.filter.options.week")}
                  </SelectItem>
                  <SelectItem value="MONTH">
                    {t("form.filter.options.month")}
                  </SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button
          type="submit"
          size="icon"
          className="h-11 w-11 min-h-0 rounded-md bg-ink text-paper hover:bg-ink-2 transition-colors shrink-0"
          aria-label={t("form.submit.label")}
        >
          <MagnifyingGlass size={14} weight="bold" />
        </Button>
      </form>
    </Form>
  );
};
