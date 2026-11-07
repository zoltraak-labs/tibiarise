"use client";
import { zodResolver } from "@hookform/resolvers/zod";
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
import { addDays } from "date-fns";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Link } from "@/i18n/routing";
import { type AppLocale, formatDate, formatNumber } from "@/lib/format";
import type { ExperienceTableValue } from "@/models/character-data.model";
import { levelExperience } from "@/utils/level-formulae";

interface GoalProps {
  experienceTable: ExperienceTableValue[];
  /** Replaces the default trigger button; rendered with `asChild`. */
  trigger?: React.ReactNode;
  /** Called with the level the user simulated, so the page can show it. */
  onApply?: (level: number) => void;
}

export const Goal = ({ experienceTable, trigger, onApply }: GoalProps) => {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("CharacterPage");
  const [showMessage, setShowMessage] = useState(false);
  const [goalLevel, setGoalLevel] = useState(0);
  const [remainingExperience, setRemainingExperience] = useState(0);
  const [days, setDays] = useState(0);
  const formSchema = z.object({
    level: z
      .string()
      .refine((value) => Number(value) >= experienceTable[0].level, {
        message: t("goal.form.level.error"),
      }),
  });

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      level: "",
    },
  });

  const totalExperience = experienceTable[0].totalExperience;

  const monthlyExperience = experienceTable.reduce(
    (acc, curr) => ({ experience: acc.experience + curr.experience }),
    { experience: 0 },
  ).experience;

  const dailyExperience = monthlyExperience / experienceTable.length;

  const onSubmit = (data: any) => {
    const goalLevelExperience = levelExperience(parseInt(data.level, 10));
    const remainingExperience = goalLevelExperience - totalExperience;
    const remainingDays = Math.ceil(remainingExperience / dailyExperience);

    onApply?.(parseInt(data.level, 10));
    setGoalLevel(parseInt(data.level, 10));
    setDays(remainingDays);
    setRemainingExperience(remainingExperience);
    setShowMessage(true);
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        {trigger ?? <Button variant="accent">{t("goal.cta.label")}</Button>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{t("goal.title")}</DialogTitle>
          <DialogDescription>{t("goal.description")}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="flex flex-col gap-4">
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
          </div>
          {showMessage && (
            <div className="flex flex-col gap-4 my-4">
              <p>
                {t.rich("goal.result.message", {
                  dailyExperienceHighlight: (chunks) => <b>{chunks}</b>,
                  goalLevelHighlight: (chunks) => <b>{chunks}</b>,
                  remainingExperienceHighlight: (chunks) => <b>{chunks}</b>,
                  daysHighlight: (chunks) => <b>{chunks}</b>,
                  goalLevel,
                  remainingExperience: formatNumber(
                    Math.round(remainingExperience),
                    locale,
                  ),
                  dailyExperience: formatNumber(
                    Math.round(dailyExperience),
                    locale,
                  ),
                  days,
                })}
              </p>

              <Separator />

              <span>
                {t("goal.result.estimatedDate")}:{" "}
                {formatDate(addDays(new Date(), days), locale, {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                })}
              </span>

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
