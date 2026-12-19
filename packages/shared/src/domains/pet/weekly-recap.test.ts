import assert from "node:assert/strict";
import test from "node:test";
import {
  asRecapLocale,
  bestDayOf,
  isQuietWeek,
  levelsGained,
  RECAP_LOCALES,
  renderWeeklyRecapEmail,
  type WeeklyRecapEmailInput,
} from "./weekly-recap";

const base: WeeklyRecapEmailInput = {
  locale: "en",
  character: "Drenhx <b>",
  petName: "Sir Brie",
  petLevel: 14,
  stats: {
    levelFrom: 714,
    levelTo: 717,
    bosses: 2,
    sparks: 118,
    bestDay: { dateKey: "2026-11-14", xp: 31_200_000 },
  },
  from: "2026-11-09",
  to: "2026-11-15",
  petImageUrl: "https://tibiarise.app/api/og/pet-frame/idle_brie_0",
  petUrl: "https://tibiarise.app/en/dashboard/pet",
  settingsUrl: "https://tibiarise.app/en/dashboard/settings#settings-pet",
};

test("levels gained never go negative and need both ends", () => {
  assert.equal(levelsGained(base.stats), 3);
  assert.equal(levelsGained({ ...base.stats, levelTo: 700 }), 0);
  assert.equal(levelsGained({ ...base.stats, levelFrom: null }), 0);
});

test("the best day is the highest positive gain", () => {
  assert.deepEqual(
    bestDayOf([
      { dateKey: "2026-11-09", xpGained: 5 },
      { dateKey: "2026-11-10", xpGained: 9 },
      { dateKey: "2026-11-11", xpGained: -50 },
    ]),
    { dateKey: "2026-11-10", xp: 9 },
  );
  assert.equal(bestDayOf([{ dateKey: "2026-11-09", xpGained: 0 }]), null);
});

test("a week with no level and no boss is quiet", () => {
  assert.equal(isQuietWeek(base.stats), false);
  assert.equal(isQuietWeek({ ...base.stats, levelTo: 714, bosses: 0 }), true);
});

test("the e-mail is narrated by the pet, escapes names and links to settings", () => {
  const mail = renderWeeklyRecapEmail(base);
  assert.match(
    mail.html,
    /We gained 3 levels, took down 2 bosses and I ate 118 sparks\./,
  );
  assert.match(mail.html, /Saturday was the best day\./);
  assert.match(mail.html, /Drenhx &lt;b&gt;/);
  assert.doesNotMatch(mail.html, /Drenhx <b>/);
  assert.ok(mail.html.includes(base.settingsUrl));
  assert.ok(mail.text.includes(base.settingsUrl));
  assert.match(mail.subject, /Sir Brie/);
  assert.ok(mail.html.includes("https://tibiarise.app/brand/mark-paper.png"));
});

test("a quiet week says nothing was lost", () => {
  const mail = renderWeeklyRecapEmail({
    ...base,
    stats: { ...base.stats, levelTo: 714, bosses: 0, bestDay: null },
  });
  assert.match(mail.html, /Quiet week\./);
  assert.match(mail.html, /Nothing was lost/);
  assert.doesNotMatch(mail.html, /best day/);
});

test("every locale renders and unknown locales fall back to English", () => {
  for (const locale of RECAP_LOCALES) {
    const mail = renderWeeklyRecapEmail({ ...base, locale });
    assert.ok(mail.html.includes(`lang="${locale}"`));
    assert.ok(mail.subject.includes("Sir Brie"));
    assert.ok(!mail.html.includes("{"), `${locale} has an unfilled slot`);
  }
  assert.equal(asRecapLocale("fr"), "en");
  assert.equal(asRecapLocale("pt"), "pt");
});

test("singular forms are used for one level and one boss", () => {
  const mail = renderWeeklyRecapEmail({
    ...base,
    stats: { ...base.stats, levelTo: 715, bosses: 1 },
  });
  assert.match(mail.html, /gained 1 level, took down 1 boss/);
});
