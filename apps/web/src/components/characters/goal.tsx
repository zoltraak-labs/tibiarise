"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { gainDay, levelExperience } from "@tibiarise/shared";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Separator,
} from "@tibiarise/ui";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Link } from "@/i18n/routing";
import { useProgressionMetrics } from "@/queries/character-data.queries";
import { formatNumberToLocale } from "@/utils/format-number";

export const Goal = () => {
  const t = useTranslations("CharacterPage");
  const format = useFormatter();
  const { metrics } = useProgressionMetrics();
  const [result, setResult] = useState<{
    goalLevel: number;
    remainingExperience: number;
    days: number;
  } | null>(null);

  const currentLevel = metrics?.currentLevel ?? 0;

  // The rate is per calendar day covered, not per stored row, so gaps in
  // tracking slow the forecast instead of being invisible to it.
  const dailyExperience = metrics?.avgXpPerCalendarDay ?? null;
  const canForecast = dailyExperience !== null && dailyExperience > 0;

  /**
   * Where the character sits on the experience curve right now.
   *
   * The stored total only describes the live level when the two agree. When the
   * character has levelled since the last ingest we fall back to the floor of
   * the current level, which is a lower bound, and say so in the result.
   */
  const trustedTotal =
    metrics && !metrics.levelDisagrees
      ? (metrics.window[0]?.totalExperience ?? null)
      : null;
  const baselineExperience = trustedTotal ?? levelExperience(currentLevel);

  const formSchema = z.object({
    level: z.string().refine((value) => Number(value) > currentLevel, {
      message: t("goal.form.level.error"),
    }),
  });

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { level: "" },
  });

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    if (!canForecast) return;
    const goalLevel = Number.parseInt(data.level, 10);
    const remainingExperience = Math.max(
      0,
      levelExperience(goalLevel) - baselineExperience,
    );
    setResult({
      goalLevel,
      remainingExperience,
      days: Math.ceil(remainingExperience / dailyExperience),
    });
  };

  const lastObserved = metrics?.lastObservedAt
    ? gainDay(metrics.lastObservedAt)
    : null;
  const observedDate = lastObserved
    ? format.dateTime(lastObserved, {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : null;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="accent">{t("goal.cta.label")}</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{t("goal.title")}</DialogTitle>
          <DialogDescription>{t("goal.description")}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          {canForecast ? (
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(onSubmit)}
                className="flex flex-col gap-3"
              >
                <FormField
                  control={form.control}
                  name="level"
                  render={({ field }) => (
                    <FormItem className="w-full">
                      <FormLabel>{t("goal.form.level.label")}</FormLabel>
                      <FormControl>
                        <Input
                          className="ring-primary"
                          inputMode="numeric"
                          placeholder={t("goal.form.level.placeholder")}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button variant="accent" type="submit">
                  {t("goal.form.submit.label")}
                </Button>
              </form>
            </Form>
          ) : (
            <p className="text-[13px] text-ink-3">{t("goal.result.noRate")}</p>
          )}

          {result && canForecast && (
            <div className="flex flex-col gap-4 my-4">
              <p>
                {t.rich("goal.result.message", {
                  dailyExperienceHighlight: (chunks) => <b>{chunks}</b>,
                  goalLevelHighlight: (chunks) => <b>{chunks}</b>,
                  remainingExperienceHighlight: (chunks) => <b>{chunks}</b>,
                  daysHighlight: (chunks) => <b>{chunks}</b>,
                  goalLevel: result.goalLevel,
                  remainingExperience: formatNumberToLocale(
                    result.remainingExperience,
                  ),
                  dailyExperience: formatNumberToLocale(
                    Math.round(dailyExperience),
                  ),
                  days: result.days,
                })}
              </p>

              <Separator />

              <span>
                {t("goal.result.estimatedDate")}:{" "}
                {format.dateTime(
                  new Date(Date.now() + result.days * 86_400_000),
                  { day: "2-digit", month: "2-digit", year: "numeric" },
                )}
              </span>

              {/* What the forecast is standing on. A confident date from stale or
                  assumed input needs to say so next to the date itself. */}
              <div className="flex flex-col gap-1.5 text-[12px] leading-relaxed text-ink-3">
                {observedDate && metrics && (
                  <span>
                    {t("goal.result.basis", {
                      days: metrics.spanDays,
                      date: observedDate,
                    })}
                  </span>
                )}
                {metrics?.isStale && metrics.staleDays !== null && (
                  <span className="text-terra-text">
                    {t("goal.result.staleWarning", {
                      days: metrics.staleDays,
                    })}
                  </span>
                )}
                {trustedTotal === null && (
                  <span>
                    {t("goal.result.assumesLevelStart", {
                      level: currentLevel,
                    })}
                  </span>
                )}
              </div>

              <Separator />

              <span className="text-center text-sm">
                {t.rich("goal.disclaimer.message", {
                  simulator: (chunks) => (
                    <Link
                      href={`/tools/experience-simulator`}
                      className="font-bold underline"
                    >
                      {chunks}
                    </Link>
                  ),
                })}
              </span>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
