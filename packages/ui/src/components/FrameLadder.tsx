import { cn } from "../utils/cn";
import { type FrameTier, ProfileFrame } from "./ProfileFrame";

export interface FrameLadderItem {
  tier: FrameTier;
  /** Material name ("Ouro"). */
  name: string;
  /** What it takes ("3 conquistas no Veterano"). */
  requirement: string;
  /** Share of characters that have it ("10%"). */
  share: string;
}

export interface FrameLadderProps {
  frames: FrameLadderItem[];
  /** The frame the character wears now; gets a gold ring. */
  current?: FrameTier;
  size?: number;
  className?: string;
}

/** The six profile frames side by side, with what each one takes. */
export function FrameLadder({
  frames,
  current,
  size = 96,
  className,
}: FrameLadderProps) {
  return (
    <ul
      className={cn(
        "grid grid-cols-[repeat(auto-fit,minmax(132px,1fr))] gap-3",
        className,
      )}
    >
      {frames.map((frame) => {
        const isCurrent = frame.tier === current;
        return (
          <li
            key={frame.tier}
            aria-current={isCurrent ? "true" : undefined}
            className={cn(
              "flex flex-col items-center gap-2 rounded-[22px] bg-paper-3 px-3 py-4 text-center",
              isCurrent && "ring-2 ring-gold-text",
            )}
          >
            <ProfileFrame
              tier={frame.tier}
              size={size}
              gapColor="var(--paper-3)"
              label={frame.name}
            >
              <div className="size-full bg-paper-4" />
            </ProfileFrame>
            <div className="text-[14px] font-semibold text-ink">
              {frame.name}
            </div>
            <div className="text-[12px] leading-snug text-ink-2">
              {frame.requirement}
            </div>
            <div className="font-mono text-[12px] text-ink-3">
              {frame.share}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
