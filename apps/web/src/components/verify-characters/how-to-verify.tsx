import { useTranslations } from "next-intl";

const STEPS = ["step1", "step2", "step3", "step4", "step5"] as const;

export const HowToVerify = () => {
  const t = useTranslations("Dashboard.VerifyCharacterPage");

  return (
    <section
      aria-labelledby="how-to-verify"
      className="rounded-[20px] bg-paper-3 p-4 sm:p-5"
    >
      <h3
        id="how-to-verify"
        className="text-[15px] font-semibold tracking-[-0.01em] text-ink"
      >
        {t("howToVerify.title")}
      </h3>
      <ol className="mt-3 flex flex-col gap-2.5">
        {STEPS.map((step, index) => (
          <li
            key={step}
            className="flex items-start gap-3 text-[14px] text-ink"
          >
            <span
              aria-hidden="true"
              className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-tint text-[12px] font-semibold text-brand-text"
            >
              {index + 1}
            </span>
            <span className="pt-0.5">
              {t(`howToVerify.instructions.${step}`)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
};
