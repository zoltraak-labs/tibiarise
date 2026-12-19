/**
 * The weekly recap e-mail, narrated by the pet in the first person plural.
 * Pure: the cron gathers the numbers and sends, this module only decides the
 * words and draws the table-based, inline-styled HTML every mail client reads.
 * Fonts: mail clients do not load Allo, so the stack names it and falls back
 * to Arial. The header symbol is a PNG of the mark (paper and light indigo).
 */

export const RECAP_LOCALES = ["en", "pt", "es", "pl"] as const;
export type RecapLocale = (typeof RECAP_LOCALES)[number];

export function asRecapLocale(value: unknown): RecapLocale {
  return (RECAP_LOCALES as readonly unknown[]).includes(value)
    ? (value as RecapLocale)
    : "en";
}

export interface WeeklyRecapStats {
  /** Level of the main character a week ago and now. */
  levelFrom: number | null;
  levelTo: number | null;
  /** Boss events the Companion sent this week. */
  bosses: number;
  /** Sparks the pet ate in the last seven closed cycles. */
  sparks: number;
  /** The cycle with the most XP: its date key (YYYY-MM-DD) and the gain. */
  bestDay: { dateKey: string; xp: number } | null;
}

export function levelsGained(stats: WeeklyRecapStats): number {
  if (stats.levelFrom === null || stats.levelTo === null) return 0;
  return Math.max(0, stats.levelTo - stats.levelFrom);
}

/** Highest positive gain of the rows, or null when there was no gain. */
export function bestDayOf(
  rows: readonly { dateKey: string; xpGained: number }[],
): WeeklyRecapStats["bestDay"] {
  let best: WeeklyRecapStats["bestDay"] = null;
  for (const row of rows) {
    if (row.xpGained > 0 && (!best || row.xpGained > best.xp)) {
      best = { dateKey: row.dateKey, xp: row.xpGained };
    }
  }
  return best;
}

/** A week with nothing to brag about is told as a quiet one. */
export function isQuietWeek(stats: WeeklyRecapStats): boolean {
  return levelsGained(stats) === 0 && stats.bosses === 0;
}

export interface WeeklyRecapEmailInput {
  locale: RecapLocale;
  character: string;
  /** The name the pet answers to. */
  petName: string;
  petLevel: number;
  stats: WeeklyRecapStats;
  /** First and last cycle of the week, YYYY-MM-DD. */
  from: string;
  to: string;
  /** Absolute URL of a still frame of the pet. */
  petImageUrl: string;
  /** Absolute URLs. */
  petUrl: string;
  settingsUrl: string;
}

type Plural = { one: string; other: string };

interface Copy {
  subject: string;
  preheader: string;
  goodTitle: string;
  quietTitle: string;
  weekLabel: string;
  levels: Plural;
  bosses: Plural;
  /** {levels}, {bosses}, {sparks}. */
  narration: string;
  narrationQuiet: string;
  bestDay: string;
  by: string;
  statLevels: string;
  statBosses: string;
  statSparks: string;
  statBestDay: string;
  statSparksSub: string;
  cta: string;
  why: string;
  stop: string;
}

const COPY: Record<RecapLocale, Copy> = {
  en: {
    subject: "{pet} and you: the week in review",
    preheader: "{levels} · {bosses} · {sparks} sparks",
    goodTitle: "Good week.",
    quietTitle: "Quiet week.",
    weekLabel: "Your week · {from} to {to}",
    levels: { one: "{n} level", other: "{n} levels" },
    bosses: { one: "{n} boss", other: "{n} bosses" },
    narration:
      "We gained {levels}, took down {bosses} and I ate {sparks} sparks.",
    narrationQuiet:
      "We rested this week and I ate {sparks} sparks. Nothing was lost.",
    bestDay: "{day} was the best day.",
    by: "{pet}, the pet of {character}",
    statLevels: "Levels",
    statBosses: "Bosses",
    statSparks: "Sparks",
    statBestDay: "Best day",
    statSparksSub: "{pet} at Lv {level}",
    cta: "See the week on TibiaRise",
    why: "You get this e-mail because you turned on the weekly recap.",
    stop: "Stop receiving it",
  },
  pt: {
    subject: "{pet} e você: a semana em resumo",
    preheader: "{levels} · {bosses} · {sparks} faíscas",
    goodTitle: "Semana boa.",
    quietTitle: "Semana tranquila.",
    weekLabel: "Sua semana · {from} a {to}",
    levels: { one: "{n} nível", other: "{n} níveis" },
    bosses: { one: "{n} boss", other: "{n} bosses" },
    narration:
      "A gente subiu {levels}, derrubou {bosses} e eu comi {sparks} faíscas.",
    narrationQuiet:
      "A gente descansou esta semana e eu comi {sparks} faíscas. Nada se perdeu.",
    bestDay: "{day} foi o melhor dia.",
    by: "{pet}, o pet do {character}",
    statLevels: "Níveis",
    statBosses: "Bosses",
    statSparks: "Faíscas",
    statBestDay: "Melhor dia",
    statSparksSub: "{pet} no Lv {level}",
    cta: "Ver a semana no TibiaRise",
    why: "Você recebe este e-mail porque ativou o resumo semanal.",
    stop: "Parar de receber",
  },
  es: {
    subject: "{pet} y tú: la semana en resumen",
    preheader: "{levels} · {bosses} · {sparks} chispas",
    goodTitle: "Buena semana.",
    quietTitle: "Semana tranquila.",
    weekLabel: "Tu semana · {from} a {to}",
    levels: { one: "{n} nivel", other: "{n} niveles" },
    bosses: { one: "{n} boss", other: "{n} bosses" },
    narration:
      "Subimos {levels}, derrotamos {bosses} y yo comí {sparks} chispas.",
    narrationQuiet:
      "Descansamos esta semana y yo comí {sparks} chispas. No se perdió nada.",
    bestDay: "{day} fue el mejor día.",
    by: "{pet}, el pet de {character}",
    statLevels: "Niveles",
    statBosses: "Bosses",
    statSparks: "Chispas",
    statBestDay: "Mejor día",
    statSparksSub: "{pet} en Lv {level}",
    cta: "Ver la semana en TibiaRise",
    why: "Recibes este correo porque activaste el resumen semanal.",
    stop: "Dejar de recibirlo",
  },
  pl: {
    subject: "{pet} i Ty: tydzień w skrócie",
    preheader: "{levels} · {bosses} · {sparks} iskier",
    goodTitle: "Dobry tydzień.",
    quietTitle: "Spokojny tydzień.",
    weekLabel: "Twój tydzień · {from} – {to}",
    levels: { one: "{n} poziom", other: "{n} poziomów" },
    bosses: { one: "{n} boss", other: "{n} bossów" },
    narration:
      "Zdobyliśmy {levels}, pokonaliśmy {bosses}, a ja zjadłem {sparks} iskier.",
    narrationQuiet:
      "W tym tygodniu odpoczywaliśmy, a ja zjadłem {sparks} iskier. Nic nie przepadło.",
    bestDay: "Najlepszy dzień: {day}.",
    by: "{pet}, pet gracza {character}",
    statLevels: "Poziomy",
    statBosses: "Bossy",
    statSparks: "Iskry",
    statBestDay: "Najlepszy dzień",
    statSparksSub: "{pet} na poz. {level}",
    cta: "Zobacz tydzień w TibiaRise",
    why: "Dostajesz tę wiadomość, bo włączono tygodniowe podsumowanie.",
    stop: "Przestań wysyłać",
  },
};

function fill(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    String(values[key] ?? ""),
  );
}

function plural(locale: RecapLocale, n: number, forms: Plural): string {
  // Polish has more forms than the two the copy needs; "other" covers them.
  const form =
    new Intl.PluralRules(locale).select(n) === "one" ? "one" : "other";
  return fill(forms[form], { n });
}

function weekday(locale: RecapLocale, dateKey: string): string {
  const day = new Date(`${dateKey}T12:00:00Z`).toLocaleDateString(locale, {
    weekday: "long",
    timeZone: "UTC",
  });
  return day.charAt(0).toUpperCase() + day.slice(1);
}

function shortDate(locale: RecapLocale, dateKey: string): string {
  return new Date(`${dateKey}T12:00:00Z`).toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function compact(locale: RecapLocale, value: number): string {
  return new Intl.NumberFormat(locale, {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export interface WeeklyRecapEmail {
  subject: string;
  html: string;
  text: string;
}

export function renderWeeklyRecapEmail(
  input: WeeklyRecapEmailInput,
): WeeklyRecapEmail {
  const { locale, stats } = input;
  const c = COPY[locale];
  const levels = levelsGained(stats);
  const quiet = isQuietWeek(stats);
  const levelsText = plural(locale, levels, c.levels);
  const bossesText = plural(locale, stats.bosses, c.bosses);
  const bestDayName = stats.bestDay
    ? weekday(locale, stats.bestDay.dateKey)
    : null;
  const narration = [
    quiet
      ? fill(c.narrationQuiet, { sparks: stats.sparks })
      : fill(c.narration, {
          levels: levelsText,
          bosses: bossesText,
          sparks: stats.sparks,
        }),
    bestDayName ? fill(c.bestDay, { day: bestDayName }) : "",
  ]
    .filter(Boolean)
    .join(" ");
  const title = quiet ? c.quietTitle : c.goodTitle;
  const subject = fill(c.subject, { pet: input.petName });
  const weekLabel = fill(c.weekLabel, {
    from: shortDate(locale, input.from),
    to: shortDate(locale, input.to),
  });
  const by = fill(c.by, { pet: input.petName, character: input.character });
  const cells: Array<[string, string, string]> = [
    [
      c.statLevels,
      `+${levels}`,
      stats.levelFrom !== null && stats.levelTo !== null
        ? `${stats.levelFrom} → ${stats.levelTo}`
        : "",
    ],
    [c.statBosses, String(stats.bosses), ""],
    [
      c.statSparks,
      `+${stats.sparks}`,
      fill(c.statSparksSub, { pet: input.petName, level: input.petLevel }),
    ],
    [
      c.statBestDay,
      stats.bestDay ? `+${compact(locale, stats.bestDay.xp)}` : "–",
      bestDayName ?? "",
    ],
  ];
  const FONT = "Allo,Arial,Helvetica,sans-serif";
  const MARK = "https://tibiarise.app/brand/mark-paper.png";
  const cell = ([label, value, sub]: [string, string, string]) =>
    `<td width="50%" style="padding:5px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#1D1E24;border-radius:20px;"><tr><td style="padding:14px 16px;font-family:${FONT};"><div style="font-size:13px;color:#9A9DA5;">${escapeHtml(label)}</div><div style="font-size:30px;font-weight:600;color:#F2F2EF;letter-spacing:-0.02em;">${escapeHtml(value)}</div><div style="font-size:12px;color:#9A9DA5;">${escapeHtml(sub)}</div></td></tr></table></td>`;

  const html = `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark light">
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#15161A;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(fill(c.preheader, { levels: levelsText, bosses: bossesText, sparks: stats.sparks }))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#15161A;">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;font-family:${FONT};color:#F2F2EF;">
<tr><td style="padding-bottom:20px;font-size:13px;color:#9A9DA5;"><img src="${MARK}" width="18" height="18" alt="" style="display:inline-block;border:0;vertical-align:middle;margin-right:8px;"><span style="font-size:18px;font-weight:600;color:#F2F2EF;vertical-align:middle;">tibiarise</span><span style="float:right;">${escapeHtml(weekLabel)}</span></td></tr>
<tr><td align="center" style="background:#1D1E24;border-radius:32px;padding:28px;">
<img src="${escapeHtml(input.petImageUrl)}" width="160" height="160" alt="${escapeHtml(input.petName)}" style="display:block;border:0;image-rendering:pixelated;">
<h1 style="margin:12px 0 0;font-size:36px;line-height:1.05;font-weight:600;letter-spacing:-0.02em;color:#F2F2EF;">${escapeHtml(title)}</h1>
<p style="margin:12px 0 0;font-size:17px;line-height:1.5;color:#F2F2EF;">${escapeHtml(narration)}</p>
<p style="margin:12px 0 0;font-size:13px;color:#9A9DA5;">${escapeHtml(by)}</p>
</td></tr>
<tr><td style="padding-top:10px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${cell(cells[0])}${cell(cells[1])}</tr><tr>${cell(cells[2])}${cell(cells[3])}</tr></table></td></tr>
<tr><td align="center" style="padding:20px 0;"><a href="${escapeHtml(input.petUrl)}" style="display:inline-block;padding:14px 26px;border-radius:999px;background:#8C8DFF;color:#15161A;font-weight:600;text-decoration:none;">${escapeHtml(c.cta)}</a></td></tr>
<tr><td align="center" style="font-size:12px;color:#9A9DA5;">${escapeHtml(c.why)} <a href="${escapeHtml(input.settingsUrl)}" style="color:#9A9DA5;">${escapeHtml(c.stop)}</a></td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  const text = [
    title,
    narration,
    by,
    "",
    ...cells.map(
      ([label, value, sub]) => `${label}: ${value}${sub ? ` (${sub})` : ""}`,
    ),
    "",
    `${c.cta}: ${input.petUrl}`,
    `${c.stop}: ${input.settingsUrl}`,
  ].join("\n");

  return { subject, html, text };
}
