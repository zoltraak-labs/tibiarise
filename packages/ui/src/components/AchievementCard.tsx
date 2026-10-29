import type React from "react";
import { cn } from "../utils/cn";
import { AchievementBadge, type AchievementTier } from "./AchievementBadge";
import { ProgressBar } from "./ProgressBar";

export interface AchievementLadderStep {
  tier: AchievementTier;
  /** Tier name ("Mestre"). */
  label: string;
  /** Threshold in words ("top 3%", "50 bi"). */
  limit: string;
  /** Share of characters that hold the tier ("2,1%"). */
  share?: string;
  /** The character already reached this tier. */
  reached: boolean;
  /** The tier the character holds now. */
  current: boolean;
}

export interface AchievementCardProps {
  name: string;
  glyph: readonly string[];
  tier: AchievementTier;
  tierLabel: string;
  /** The rule in one sentence. */
  rule: string;
  /** Accessible name of the badge ("Predador, Mestre, top 2,1%"). */
  badgeLabel: string;
  /** Headline number, already formatted for the locale. */
  value: string;
  unit?: string;
  /** Mono line under the value ("melhor server save · 28 set · top 2,1%"). */
  detail?: string;
  /** No mark yet: grey badge, muted value and `lockedText`. */
  locked?: boolean;
  lockedText?: string;
  progress?: {
    /** 0..1 towards the next tier. */
    value: number;
    /** Left label ("Lendário: entrar no top 1%"). */
    label: string;
    /** Right value ("faltam 7,6 bi"). */
    amount?: string;
  };
  ladder: AchievementLadderStep[];
  /** Slot in the top-right corner, e.g. the "feature on profile" toggle. */
  action?: React.ReactNode;
  className?: string;
}

/** Card of one achievement on the achievements page. */
export function AchievementCard({
  name,
  glyph,
  tier,
  tierLabel,
  rule,
  badgeLabel,
  value,
  unit,
  detail,
  locked = false,
  lockedText,
  progress,
  ladder,
  action,
  className,
}: AchievementCardProps) {
  return (
    <article
      className={cn(
        "flex flex-col gap-4 rounded-[28px] bg-paper-2 p-6 shadow-[var(--shadow)]",
        className,
      )}
    >
      <div className="flex items-start gap-4">
        <AchievementBadge
          glyph={glyph}
          tier={tier}
          locked={locked}
          size={72}
          label={badgeLabel}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">
              {name}
            </h3>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[11px] font-medium",
                locked || tier === "none"
                  ? "bg-ink-4 text-ink-3"
                  : tier === "veterano"
                    ? "bg-gold-tint text-gold-text"
                    : "bg-paper-3 text-ink",
              )}
            >
              {tierLabel}
            </span>
          </div>
          <p className="mt-1 text-[13px] leading-snug text-ink-2">{rule}</p>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>

      <div>
        <div
          className={cn(
            "font-display text-[34px] font-semibold leading-none tracking-[-0.02em]",
            locked ? "text-ink-2" : "text-ink",
          )}
          style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
        >
          {value}
          {unit ? (
            <span className="ml-1.5 font-sans text-[15px] font-medium text-ink-2">
              {unit}
            </span>
          ) : null}
        </div>
        {locked && lockedText ? (
          <p className="mt-2 text-[13px] text-ink-2">{lockedText}</p>
        ) : detail ? (
          <p className="mt-2 font-mono text-[12px] text-ink-3">{detail}</p>
        ) : null}
      </div>

      {progress ? (
        <div>
          <ProgressBar
            value={progress.value}
            label={progress.label}
            height={8}
          />
          <div className="mt-1.5 flex items-baseline justify-between gap-3 text-[12px]">
            <span className="text-ink-2">{progress.label}</span>
            {progress.amount ? (
              <span className="font-mono text-ink-3">{progress.amount}</span>
            ) : null}
          </div>
        </div>
      ) : null}

      <ol className="grid grid-cols-5 gap-1">
        {ladder.map((step) => (
          <li
            key={step.tier}
            aria-current={step.current ? "step" : undefined}
            className={cn(
              "flex flex-col items-center gap-1 rounded-[14px] px-1 py-2 text-center",
              step.current && "bg-paper-3",
              !step.reached && "opacity-[0.32]",
            )}
          >
            <AchievementBadge
              glyph={glyph}
              tier={step.tier}
              size={32}
              label={step.label}
            />
            <span className="font-mono text-[10px] leading-tight text-ink-2">
              {step.limit}
            </span>
            {step.share ? (
              <span className="text-[10px] leading-tight text-ink-3">
                {step.share}
              </span>
            ) : null}
          </li>
        ))}
      </ol>
    </article>
  );
}
