import type { ReactNode } from "react";

/** A labelled on/off switch with an optional detail line. */
export function Toggle({
  label,
  detail,
  checked,
  onChange,
}: {
  label: string;
  detail?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="row toggle-row">
      <span>
        <span className="row-label">{label}</span>
        {detail && <span className="row-detail">{detail}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-checked={checked}
        className="switch"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

/** A small set of choices shown as one pill. */
export function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          className={option.value === value ? "on" : ""}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function PageHeader({
  title,
  lead,
  children,
}: {
  title: string;
  lead?: string;
  children?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        <h1 className="page-title">{title}</h1>
        {lead && <p className="muted">{lead}</p>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </header>
  );
}

const PATHS = {
  home: "M3 11l9-7 9 7v9H3zM10 20v-6h4v6",
  mirrors:
    "M5 4h9a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2zM12 11h7a2 2 0 012 2v5a2 2 0 01-2 2h-7a2 2 0 01-2-2v-2",
  party:
    "M8 6a3 3 0 110 6 3 3 0 010-6zM17 7.5a2.5 2.5 0 110 5 2.5 2.5 0 010-5zM3 19c0-3 2.5-5 5-5s5 2 5 5M14 19c0-2 1.5-4 3-4s4 2 4 4",
  timers: "M12 5a8 8 0 110 16 8 8 0 010-16zM12 9v4l3 2M9 2h6",
  snap: "M4 8h3l2-3h6l2 3h3v11H4zM12 9.5a3.5 3.5 0 110 7 3.5 3.5 0 010-7z",
  hunts: "M4 19V5M4 19h16M8 15l3-4 3 2 5-6",
  settings:
    "M12 9a3 3 0 110 6 3 3 0 010-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1",
  plus: "M12 5v14M5 12h14",
  play: "M8 5l11 7-11 7z",
  pause: "M8 5v14M16 5v14",
  reset: "M4 12a8 8 0 108-8H8M8 1v6h6",
  trash: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 110 6 3 3 0 010-6z",
  eyeOff:
    "M3 3l18 18M10 5.2A10 10 0 0122 12s-1 2-3 3.8M6 7c-3 2-4 5-4 5s4 7 10 7c1.5 0 3-.4 4-1",
  pen: "M4 20l4-1L19 8l-3-3L5 16z",
  minus: "M5 12h14",
  more: "M4.5 12h1M11.5 12h1M18.5 12h1",
  volume: "M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 010 6",
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
