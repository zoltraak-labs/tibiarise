import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

const testUrl = process.env.TEST_DATABASE_URL;

if (testUrl && !new URL(testUrl).pathname.toLowerCase().includes("test")) {
  throw new Error(
    "Refusing to run integration tests: TEST_DATABASE_URL must name a test database",
  );
}

test("choose, hatch, meal and evolution against PostgreSQL", {
  skip: !testUrl,
}, async () => {
  process.env.DATABASE_URL = testUrl;
  const { prisma } = await import("@tibiarise/database");
  const { createPetActions } = await import("./pet-actions");
  const { getPetState, loadPublicPets } = await import("./pet-state");
  const { hatchPetOnVerification } = await import("./hatch");

  const suffix = randomUUID().slice(0, 8);
  const email = `pet-${suffix}@example.test`;
  let clock = new Date("2026-09-10T12:00:00.000Z");
  const actions = createPetActions({
    db: prisma,
    getEmail: async () => email,
    now: () => clock,
    enabled: () => true,
  });

  try {
    // A brand new account has no User row: choosing the egg creates it.
    assert.equal(await prisma.user.count({ where: { email } }), 0);
    assert.deepEqual(await actions.choose("brasa", "  Cinza "), {
      ok: true,
      hatched: false,
    });
    let state = await getPetState(prisma, email, clock);
    assert.equal(state?.species, "brasa");
    assert.equal(state?.name, "Cinza");
    assert.equal(state?.hatched, false);
    assert.equal(state?.level, 0);

    // The egg can be swapped until it hatches.
    assert.deepEqual(await actions.choose("bo"), { ok: true, hatched: false });
    assert.equal((await getPetState(prisma, email, clock))?.species, "bo");
    assert.deepEqual(await actions.choose("nope"), {
      ok: false,
      error: "invalid",
    });

    // Verifying a character hatches it, once.
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    const hatched = await prisma.$transaction((tx) =>
      hatchPetOnVerification(tx, user.id, clock),
    );
    assert.equal(hatched.hatched, true);
    assert.equal(
      (await prisma.$transaction((tx) => hatchPetOnVerification(tx, user.id)))
        .hatched,
      false,
    );
    assert.deepEqual(await actions.choose("pipo"), {
      ok: false,
      error: "hatched",
    });

    state = await getPetState(prisma, email, clock);
    assert.equal(state?.level, 1);
    assert.equal(state?.stage, "baby");
    assert.equal(state?.showMeal, false);

    // A closed cycle feeds it: the meal shows once, then it is marked seen.
    const pet = await prisma.pet.findUniqueOrThrow({
      where: { userId: user.id },
    });
    await prisma.petFeed.create({
      data: {
        petId: pet.id,
        cycleDate: new Date("2026-09-11T00:00:00.000Z"),
        sparks: 16,
        breakdown: { presence: 10, performance: 5, companion: 1, streak: 0 },
        mood: "normal",
      },
    });
    await prisma.pet.update({ where: { id: pet.id }, data: { sparks: 16 } });
    state = await getPetState(prisma, email, clock);
    assert.equal(state?.showMeal, true);
    assert.equal(state?.lastFeed?.breakdown.companion, 1);
    await actions.markMealSeen("2026-09-11");
    assert.equal((await getPetState(prisma, email, clock))?.showMeal, false);

    // Reaching Lv 10 raises the evolution modal, which outranks the meal.
    await prisma.pet.update({ where: { id: pet.id }, data: { sparks: 200 } });
    await prisma.petFeed.create({
      data: {
        petId: pet.id,
        cycleDate: new Date("2026-09-12T00:00:00.000Z"),
        sparks: 20,
        breakdown: { presence: 10, performance: 10, companion: 0, streak: 0 },
        mood: "radiante",
      },
    });
    state = await getPetState(prisma, email, clock);
    assert.equal(state?.stage, "young");
    assert.equal(state?.showEvolution, true);
    assert.equal(state?.showMeal, false);
    await actions.markStageSeen("young");
    state = await getPetState(prisma, email, clock);
    assert.equal(state?.showEvolution, false);
    assert.equal(state?.showMeal, true);

    // Welcome back: three closed cycles with no sparks since the last visit.
    await actions.markMealSeen("2026-09-12");
    clock = new Date("2026-09-12T12:00:00.000Z");
    await actions.markVisit();
    for (const day of ["13", "14", "15"]) {
      await prisma.petFeed.create({
        data: {
          petId: pet.id,
          cycleDate: new Date(`2026-09-${day}T00:00:00.000Z`),
          sparks: 0,
          breakdown: { presence: 0, performance: 0, companion: 0, streak: 0 },
          mood: "cochilando",
        },
      });
    }
    await actions.markMealSeen("2026-09-15");
    state = await getPetState(
      prisma,
      email,
      new Date("2026-09-16T12:00:00.000Z"),
    );
    assert.equal(state?.showWelcomeBack, true);

    // Hiding keeps the pet out of public places.
    assert.equal((await loadPublicPets(prisma, [user.id], "profile")).size, 1);
    await actions.update({ hidden: true });
    assert.equal((await loadPublicPets(prisma, [user.id], "profile")).size, 0);
    await actions.update({ hidden: false, showInParty: false });
    assert.equal((await loadPublicPets(prisma, [user.id], "party")).size, 0);
    assert.equal((await loadPublicPets(prisma, [user.id], "overlay")).size, 1);
  } finally {
    await prisma.user.deleteMany({ where: { email } });
  }
});

test("an account with a verified character hatches the egg at once", {
  skip: !testUrl,
}, async () => {
  process.env.DATABASE_URL = testUrl;
  const { prisma } = await import("@tibiarise/database");
  const { createPetActions } = await import("./pet-actions");

  const suffix = randomUUID().slice(0, 8);
  const email = `pet-old-${suffix}@example.test`;
  const user = await prisma.user.create({ data: { email } });
  try {
    await prisma.character.create({
      data: {
        name: `Old Hand ${suffix}`,
        world: "Antica",
        level: 80,
        experience: BigInt(1),
        userId: user.id,
        verified: true,
      },
    });
    const actions = createPetActions({
      db: prisma,
      getEmail: async () => email,
      now: () => new Date(),
      enabled: () => true,
    });
    assert.deepEqual(await actions.choose("musgo"), {
      ok: true,
      hatched: true,
    });
    const pet = await prisma.pet.findUniqueOrThrow({
      where: { userId: user.id },
    });
    assert.ok(pet.hatchedAt);
    assert.equal(pet.sparks, 0);
  } finally {
    await prisma.character.deleteMany({
      where: { name: { contains: suffix } },
    });
    await prisma.user.deleteMany({ where: { email } });
  }
});

test("pet writes do nothing while the flag is off or signed out", {
  skip: !testUrl,
}, async () => {
  process.env.DATABASE_URL = testUrl;
  const { prisma } = await import("@tibiarise/database");
  const { createPetActions } = await import("./pet-actions");
  const off = createPetActions({
    db: prisma,
    getEmail: async () => "x@example.test",
    now: () => new Date(),
    enabled: () => false,
  });
  assert.deepEqual(await off.choose("brie"), { ok: false, error: "disabled" });
  const out = createPetActions({
    db: prisma,
    getEmail: async () => null,
    now: () => new Date(),
    enabled: () => true,
  });
  assert.deepEqual(await out.choose("brie"), {
    ok: false,
    error: "unauthorized",
  });
});
