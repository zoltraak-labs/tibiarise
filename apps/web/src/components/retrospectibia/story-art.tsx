import type { StoryCard } from "@/domains/retrospectibia";

/**
 * Wrapped-style stages: a flat, saturated colour per card and a few big
 * geometric shapes. The colours are the same in light and dark on purpose:
 * each card is its own poster, and the ink on top clears 8:1 on all of them.
 */
export const STAGE_INK = "#0d0e10";

type Art = "rings" | "stripes" | "blocks" | "dots";

interface Stage {
  background: string;
  art: Art;
}

const STAGES: Record<StoryCard["id"], Stage> = {
  intro: { background: "#8c8dff", art: "rings" },
  tracking: { background: "#7fa7d9", art: "rings" },
  xp: { background: "#f6d365", art: "stripes" },
  months: { background: "#7fe3ac", art: "blocks" },
  "best-day": { background: "#ffa676", art: "blocks" },
  levels: { background: "#d2aeff", art: "rings" },
  rank: { background: "#8c8dff", art: "stripes" },
  "active-days": { background: "#7fe3ac", art: "dots" },
  streak: { background: "#ffa676", art: "stripes" },
  bosses: { background: "#d2aeff", art: "blocks" },
  "achievement-events": { background: "#f6d365", art: "dots" },
  finds: { background: "#7fe3ac", art: "dots" },
  "level-ups": { background: "#d2aeff", art: "stripes" },
  deaths: { background: "#ff8a80", art: "rings" },
  hunts: { background: "#7fa7d9", art: "dots" },
  profit: { background: "#f6d365", art: "blocks" },
  badges: { background: "#d2aeff", art: "rings" },
  persona: { background: "#f6d365", art: "rings" },
  summary: { background: "#8c8dff", art: "stripes" },
};

export function stageFor(id: StoryCard["id"]): Stage {
  return STAGES[id];
}

/**
 * Two large corner motifs, tone on tone: the ink is faint so the progress
 * bar and the buttons that sit over them stay easy to read. They ease in
 * when the card changes, then rings turn slowly and the rest drift.
 */
export function StoryArt({ art }: { art: Art }) {
  const idle = art === "rings" ? "story-spin" : "story-drift";
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden opacity-[0.13]"
    >
      <div className="story-art-in absolute -right-[18%] -top-[22%] aspect-square w-[min(78%,620px)]">
        <Motif art={art} className={`size-full ${idle}`} />
      </div>
      <div className="story-art-in absolute -bottom-[24%] -left-[18%] aspect-square w-[min(70%,540px)] rotate-180">
        <Motif art={art} className={`size-full ${idle}`} />
      </div>
    </div>
  );
}

function Motif({ art, className }: { art: Art; className: string }) {
  const stroke = STAGE_INK;
  switch (art) {
    case "rings":
      return (
        <svg viewBox="0 0 200 200" className={className} fill="none">
          {[92, 74, 56, 38, 20].map((r, i) => (
            <circle
              key={r}
              cx="100"
              cy="100"
              r={r}
              stroke={stroke}
              strokeWidth="6"
              opacity={i % 2 === 0 ? 1 : 0.35}
            />
          ))}
        </svg>
      );
    case "stripes":
      return (
        <svg
          viewBox="0 0 200 200"
          className={className}
          fill={stroke}
          style={{ clipPath: "circle(50%)" }}
        >
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <path
              key={i}
              d={`M${-20 + i * 32} 220 L${60 + i * 32} -20 L${76 + i * 32} -20 L${-4 + i * 32} 220Z`}
              opacity={i % 2 === 0 ? 1 : 0.25}
            />
          ))}
        </svg>
      );
    case "blocks":
      return (
        <svg viewBox="0 0 200 200" className={className} fill={stroke}>
          <path d="M0 200V100a100 100 0 0 1 100 100Z" />
          <path d="M100 100V0a100 100 0 0 1 100 100Z" opacity="0.35" />
          <path d="M100 200V100h100a100 100 0 0 1-100 100Z" opacity="0.7" />
          <circle cx="50" cy="50" r="50" opacity="0.15" />
        </svg>
      );
    case "dots":
      return (
        <svg viewBox="0 0 200 200" className={className} fill={stroke}>
          {[0, 1, 2, 3].flatMap((row) =>
            [0, 1, 2, 3].map((col) => (
              <circle
                key={`${row}-${col}`}
                cx={25 + col * 50}
                cy={25 + row * 50}
                r={(row + col) % 2 === 0 ? 20 : 8}
                opacity={(row + col) % 3 === 0 ? 1 : 0.4}
              />
            )),
          )}
        </svg>
      );
  }
}
