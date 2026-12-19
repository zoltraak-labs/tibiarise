import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ascensaoMark,
  bestStreakOf,
  COLLECTION_TIERS,
  capTierByTrackedDays,
  type DayXp,
  eliteMark,
  type FrameBadge,
  flagOutlierDays,
  getFrameProgress,
  getFrameTier,
  type Hunt,
  type PvpFamily,
  performanceMetrics,
  predadorMark,
  tierForPercentile,
  tierForValue,
  vocationFamilyOf,
} from "./index";

function days(values: number[], start = "2026-01-01"): DayXp[] {
  return values.map((xp, i) => {
    const d = new Date(`${start}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + i);
    return { date: d.toISOString().slice(0, 10), xp };
  });
}

const badge = (
  id: FrameBadge["id"],
  tier: FrameBadge["tier"],
  category: FrameBadge["category"] = "colecao",
  extra: Partial<FrameBadge> = {},
): FrameBadge => ({ id, tier, category, ...extra });

describe("tier limits", () => {
  it("promotes at the exact limit and not just below it", () => {
    for (const [id, limits] of Object.entries(COLLECTION_TIERS)) {
      for (const tier of [
        "novato",
        "cacador",
        "veterano",
        "mestre",
        "lendario",
      ] as const) {
        assert.equal(tierForValue(limits[tier], limits), tier, `${id} ${tier}`);
        assert.notEqual(
          tierForValue(limits[tier] - 1, limits),
          tier,
          `${id} below ${tier}`,
        );
      }
    }
  });

  it("maps percentiles: 2.1% is Mestre, 1% is Lendário", () => {
    assert.equal(tierForPercentile(0.021), "mestre");
    assert.equal(tierForPercentile(0.01), "lendario");
    assert.equal(tierForPercentile(0.0101), "mestre");
    assert.equal(tierForPercentile(0.5), "novato");
    assert.equal(tierForPercentile(0.51), "none");
  });

  it("caps Mestre at 30 and Lendário at 90 tracked server saves", () => {
    assert.equal(capTierByTrackedDays("lendario", 89), "mestre");
    assert.equal(capTierByTrackedDays("lendario", 90), "lendario");
    assert.equal(capTierByTrackedDays("lendario", 29), "veterano");
    assert.equal(capTierByTrackedDays("mestre", 29), "veterano");
    assert.equal(capTierByTrackedDays("mestre", 30), "mestre");
  });
});

describe("hardcore outliers", () => {
  const base = Array.from({ length: 10 }, () => 100);

  it("keeps 2.9× the median and flags 3.1×", () => {
    const result = flagOutlierDays(days([...base, 290, 310]));
    assert.equal(result[10].outlier, false);
    assert.equal(result[11].outlier, true);
  });

  it("flags nothing with fewer than 7 days with XP", () => {
    const result = flagOutlierDays(days([100, 100, 100, 100, 100, 1000]));
    assert.ok(result.every((day) => !day.outlier));
    const zeros = flagOutlierDays(
      days([0, 0, 0, 0, 100, 100, 100, 100, 100, 5000]),
    );
    assert.ok(zeros.every((day) => !day.outlier));
  });

  it("predador averages the three best counted days on hardcore", () => {
    const series = days([...base, 120, 140, 160, 9000]);
    const mark = predadorMark(series, "hardcore");
    assert.equal(mark.value, (160 + 140 + 120) / 3);
    assert.equal(predadorMark(series, "regular").value, 9000);
  });

  it("ascensão sums seven consecutive days and skips outliers on hardcore", () => {
    const series = days([...base, 10_000, 100, 100, 100, 100, 100, 100]);
    assert.equal(ascensaoMark(series, "regular").value, 10_000 + 600);
    assert.equal(ascensaoMark(series, "hardcore").value, 700);
  });
});

describe("elite", () => {
  const hunt = (i: number, xp: number): Hunt => ({
    date: `2026-02-${String(i + 1).padStart(2, "0")}`,
    xp,
    minutes: 60,
  });

  it("stays locked below ten hunts with XP", () => {
    assert.equal(
      eliteMark(
        Array.from({ length: 9 }, (_, i) => hunt(i, 100)),
        "regular",
      ),
      null,
    );
    const noXp = Array.from({ length: 12 }, (_, i) => hunt(i, 0));
    assert.equal(eliteMark(noXp, "regular"), null);
  });

  it("keeps the best average of ten consecutive hunts", () => {
    const hunts = [
      ...Array.from({ length: 10 }, (_, i) => hunt(i, 1000)),
      ...Array.from({ length: 10 }, (_, i) => hunt(10 + i, 100)),
    ];
    const mark = eliteMark(hunts, "regular");
    assert.equal(mark?.best.value, 1000);
    assert.equal(mark?.current, 100);
  });

  it("drops a hardcore hunt above 3× the median XP/h", () => {
    const hunts = [
      ...Array.from({ length: 9 }, (_, i) => hunt(i, 100)),
      hunt(9, 5000),
    ];
    assert.equal(eliteMark(hunts, "hardcore")?.best.value, 100);
    assert.ok((eliteMark(hunts, "regular")?.best.value ?? 0) > 100);
  });

  it("measures the 3× limit against the character's own history, not the window", () => {
    // Last ten hunts: four normal and six bought. The window's own median is
    // inflated, the trailing 30 hunts keep it at 100 XP/h.
    const hunts = [
      ...Array.from({ length: 24 }, (_, i) => hunt(i, 100)),
      ...Array.from({ length: 6 }, (_, i) => hunt(24 + i, 5000)),
    ];
    assert.equal(eliteMark(hunts, "hardcore")?.current, 100);
    assert.equal(eliteMark(hunts, "hardcore")?.best.value, 100);
    assert.ok((eliteMark(hunts, "regular")?.current ?? 0) > 1000);
  });
});

describe("streak and vocation", () => {
  it("finds the longest run of consecutive days", () => {
    assert.equal(
      bestStreakOf([
        "2026-01-01",
        "2026-01-02",
        "2026-01-04",
        "2026-01-05",
        "2026-01-06",
      ]),
      3,
    );
    assert.equal(bestStreakOf([]), 0);
  });

  it("joins base and promoted vocations", () => {
    assert.equal(vocationFamilyOf("Elite Knight"), "knight");
    assert.equal(vocationFamilyOf("Master Sorcerer"), "sorcerer");
    assert.equal(vocationFamilyOf("Exalted Monk"), "monk");
    assert.equal(vocationFamilyOf("None"), null);
  });
});

describe("getFrameTier", () => {
  it("is none without achievements and novato with one", () => {
    assert.equal(getFrameTier([]), "none");
    assert.equal(getFrameTier([badge("presenca", "none")]), "none");
    assert.equal(getFrameTier([badge("presenca", "novato")]), "novato");
  });

  it("needs three achievements for higher tiers", () => {
    const two = [
      badge("presenca", "veterano"),
      badge("sem_intervalo", "veterano"),
    ];
    assert.equal(getFrameTier(two), "novato");
  });

  it("counts achievements above the tier too", () => {
    const list = [
      badge("presenca", "mestre"),
      badge("sem_intervalo", "veterano"),
      badge("a_grande_conta", "veterano"),
    ];
    assert.equal(getFrameTier(list), "veterano");
  });

  it("three Lendário collection badges only reach Mestre", () => {
    const list = [
      badge("presenca", "lendario"),
      badge("sem_intervalo", "lendario"),
      badge("a_grande_conta", "lendario"),
    ];
    assert.equal(getFrameTier(list), "mestre");
  });

  it("two Lendário and one Mestre is Mestre", () => {
    const list = [
      badge("predador", "lendario", "desempenho"),
      badge("presenca", "lendario"),
      badge("sem_intervalo", "mestre"),
    ];
    assert.equal(getFrameTier(list), "mestre");
  });

  it("three Lendário with a performance one is Lendário", () => {
    const list = [
      badge("predador", "lendario", "desempenho"),
      badge("presenca", "lendario"),
      badge("sem_intervalo", "lendario"),
    ];
    assert.equal(getFrameTier(list), "lendario");
  });

  it("ignores hidden profit and locked achievements", () => {
    const list = [
      badge("presenca", "mestre"),
      badge("sem_intervalo", "mestre"),
      badge("cacador_de_ouro", "mestre", "colecao", { hidden: true }),
      badge("elite", "mestre", "desempenho", { locked: true }),
    ];
    assert.equal(getFrameTier(list), "novato");
    assert.equal(getFrameTier(list.slice(0, 2)), "novato");
  });

  it("reports the closest achievements towards the next frame", () => {
    const list = [
      badge("presenca", "mestre"),
      badge("sem_intervalo", "veterano", "colecao", { progress: 0.9 }),
      badge("a_grande_conta", "cacador", "colecao", { progress: 0.1 }),
    ];
    const progress = getFrameProgress(list);
    assert.equal(progress.current, "cacador");
    assert.equal(progress.next, "veterano");
    assert.equal(progress.have, 2);
    assert.equal(progress.closest[0].id, "a_grande_conta");
  });
});

describe("world family transfers", () => {
  const familyOfWorld = (world: string): PvpFamily =>
    world === "Hardia" ? "hardcore" : "regular";

  it("leaves days from another family out of performance", () => {
    const old = days([9000, 8000, 7000], "2026-01-01").map((day) => ({
      ...day,
      world: "Hardia",
    }));
    const recent = days([100, 120, 90], "2026-02-01").map((day) => ({
      ...day,
      world: "Antica",
    }));
    const metrics = performanceMetrics({
      days: [...old, ...recent],
      hunts: [],
      family: "regular",
      familyOfWorld,
    });
    assert.equal(metrics.predador.value, 120);
    assert.equal(metrics.elite, null);
  });

  it("counts days with an unknown world as the current family", () => {
    const metrics = performanceMetrics({
      days: days([500]),
      hunts: [],
      family: "regular",
      familyOfWorld,
    });
    assert.equal(metrics.predador.value, 500);
  });
});
