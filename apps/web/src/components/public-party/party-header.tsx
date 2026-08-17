import { Badge } from "@tibiarise/ui";
import { InitialAvatar } from "./primitives";

export function PartyHeader({
  name,
  kindLabel,
  world,
  slug,
  createdLabel,
  description,
  memberNames,
  meta,
}: {
  name: string;
  kindLabel: string;
  world: string;
  slug: string;
  createdLabel: string;
  description: string | null;
  memberNames: string[];
  meta: string;
}) {
  return (
    <div className="flex flex-wrap items-start gap-[18px] pt-7 pb-6 border-b border-border">
      <div className="w-[68px] h-[68px] rounded-md bg-paper-2 border border-border-strong flex items-center justify-center text-[30px] font-light tracking-[-0.03em] text-ink flex-shrink-0">
        {name.charAt(0).toUpperCase()}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center flex-wrap gap-2.5 mb-1.5">
          <h1 className="m-0 text-[26px] font-medium tracking-[-0.03em] text-ink">
            {name}
          </h1>
          <Badge variant="neutral">{kindLabel}</Badge>
        </div>
        <div className="font-mono text-[11px] text-ink-3 mb-2.5">
          {world} · /party/{slug} · {createdLabel}
        </div>
        {description ? (
          <p className="m-0 max-w-[560px] text-sm leading-[1.7] text-ink-2 text-pretty">
            {description}
          </p>
        ) : null}
      </div>

      <div className="ml-auto flex flex-col gap-2.5 items-end flex-shrink-0">
        <div className="flex gap-1.5">
          {memberNames.map((memberName) => (
            <InitialAvatar key={memberName} name={memberName} />
          ))}
        </div>
        <div className="font-mono text-[11px] text-ink-3 text-right">
          {meta}
        </div>
      </div>
    </div>
  );
}
