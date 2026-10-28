import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

const testUrl = process.env.TEST_DATABASE_URL;
const enabled = Boolean(testUrl);

if (testUrl && !new URL(testUrl).pathname.toLowerCase().includes("test")) {
  throw new Error(
    "Refusing to run integration tests: TEST_DATABASE_URL must name a test database",
  );
}

const session = `Session data: From 2026-10-28, 19:58:02 to 2026-10-28, 21:40:11
Session: 01:42h
Loot Type: Market
Loot: 4,218,300
Supplies: 1,902,110
Balance: 2,316,190
Gui Integration (Leader)
	Loot: 4,218,300
	Supplies: 1,902,110
	Balance: 2,316,190
	Damage: 1
	Healing: 1`;

test("companion events, hunt sessions and alerts against PostgreSQL", {
  skip: !enabled,
}, async (t) => {
  process.env.DATABASE_URL = testUrl;
  const { prisma } = await import("@tibiarise/database");
  const { acceptEventBatch } = await import("./accept-events");
  const { createAlertsGet } = await import(
    "@/app/api/overlay/[token]/alerts/handler"
  );
  const { persistHuntSession } = await import(
    "@/domains/party-tracking/persist-hunt-session"
  );
  const { huntSessionKey } = await import(
    "@/domains/party-tracking/session-key"
  );
  const { getCharacterTimeline } = await import(
    "@/services/character/get-character-timeline"
  );

  const suffix = randomUUID().slice(0, 8);
  const user = await prisma.user.create({
    data: { email: `companion-${suffix}@example.test` },
  });
  const character = await prisma.character.create({
    data: {
      name: `Gui Integration ${suffix}`,
      world: "Descubra",
      level: 1368,
      experience: BigInt(1),
      verified: true,
      userId: user.id,
    },
  });
  const device = await prisma.companionDevice.create({
    data: { userId: user.id, status: "PAIRED" },
  });

  try {
    await t.test("the same event is stored once", async () => {
      const context = {
        deviceId: device.id,
        characters: [{ id: character.id, name: character.name }],
        now: Date.now(),
        create: (
          record: Parameters<typeof prisma.characterEvent.create>[0]["data"],
        ) => prisma.characterEvent.create({ data: record }),
      };
      const event = {
        characterName: character.name,
        type: "LEVEL_UP",
        occurredAt: "2026-10-28T21:43:00.000Z",
      };
      const results = await acceptEventBatch([event, event], context as never);
      assert.deepEqual(results, [
        { status: "accepted" },
        { status: "duplicate" },
      ]);
      assert.equal(
        await prisma.characterEvent.count({
          where: { characterId: character.id },
        }),
        1,
      );
    });

    await t.test(
      "the alerts cursor returns only newer events, oldest first",
      async () => {
        const overlay = await prisma.overlayConfig.create({
          data: {
            userId: user.id,
            characterId: character.id,
            token: `tok-${suffix}`,
          },
        });
        // Start after the events earlier subtests stored.
        const latest = await prisma.characterEvent.findFirst({
          where: { characterId: character.id },
          orderBy: { receivedAt: "desc" },
          select: { receivedAt: true },
        });
        const cursor = latest?.receivedAt ?? new Date(0);
        const now = new Date(cursor.getTime() + 1000);
        await prisma.characterEvent.createMany({
          data: [
            {
              characterId: character.id,
              type: "ACHIEVEMENT",
              name: "Alumni",
              occurredAt: new Date(now.getTime() - 2000),
              receivedAt: now,
            },
            {
              characterId: character.id,
              type: "BOSS_DEFEATED",
              occurredAt: new Date(now.getTime() - 3000),
              receivedAt: now,
            },
            {
              characterId: character.id,
              type: "SKILL_UP",
              occurredAt: new Date(now.getTime() - 1000),
              receivedAt: now,
            },
          ],
        });

        const get = createAlertsGet({ db: prisma, now: Date.now });
        const response = await get(
          new Request(
            `http://test/api/overlay/${overlay.token}/alerts?after=${cursor.toISOString()}`,
          ),
          { params: Promise.resolve({ token: overlay.token }) },
        );
        const body = await response.json();
        assert.deepEqual(
          body.alerts.map((a: { type: string }) => a.type),
          ["BOSS_DEFEATED", "ACHIEVEMENT"],
        );
        assert.equal(body.cursor, now.toISOString());
      },
    );

    await t.test(
      "the cursor moves to the newest event received, so nothing replays",
      async () => {
        const overlay = await prisma.overlayConfig.findFirstOrThrow({
          where: { userId: user.id },
        });
        const latest = await prisma.characterEvent.findFirst({
          where: { characterId: character.id },
          orderBy: { receivedAt: "desc" },
          select: { receivedAt: true },
        });
        const start = new Date((latest?.receivedAt.getTime() ?? 0) + 1000);
        const received = [0, 1000, 2000].map(
          (offset) => new Date(start.getTime() + offset),
        );
        await prisma.characterEvent.createMany({
          data: received.map((receivedAt, index) => ({
            characterId: character.id,
            type: "ACHIEVEMENT" as const,
            name: `Cursor ${index}`,
            occurredAt: receivedAt,
            receivedAt,
          })),
        });

        const get = createAlertsGet({
          db: prisma,
          now: () => received[2].getTime(),
        });
        const response = await get(
          new Request(
            `http://test/api/overlay/${overlay.token}/alerts?after=${new Date(start.getTime() - 1).toISOString()}`,
          ),
          { params: Promise.resolve({ token: overlay.token }) },
        );
        const body = await response.json();
        assert.deepEqual(
          body.alerts.map((a: { name: string }) => a.name),
          ["Cursor 0", "Cursor 1", "Cursor 2"],
        );
        assert.equal(body.cursor, received[2].toISOString());
      },
    );

    await t.test(
      "the profile timeline lists the newest event first",
      async () => {
        const page = await getCharacterTimeline(character.name, {}, prisma);
        const times = (page?.events ?? []).map((event) =>
          Date.parse(event.occurredAt),
        );
        assert.ok(times.length >= 3);
        assert.deepEqual(
          times,
          [...times].sort((a, b) => b - a),
        );
        assert.equal(page?.events[0].name, "Cursor 2");
      },
    );

    await t.test(
      "the same copied hunt session is saved once per party",
      async () => {
        const party = await prisma.party.create({
          data: { name: `Party ${suffix}`, createdBy: user.id },
        });
        const key = huntSessionKey(session) ?? "";
        const save = () =>
          persistHuntSession(
            (args) => prisma.huntSession.create(args),
            party.id,
            [],
            { huntName: "Hunt", rawSessionData: session },
            { sessionKey: key },
          );
        await save();
        await assert.rejects(save(), (error: { code?: string }) => {
          assert.equal(error.code, "P2002");
          return true;
        });
        assert.equal(
          await prisma.huntSession.count({ where: { partyId: party.id } }),
          1,
        );
      },
    );

    await t.test(
      "a solo session key is stored once per character, site entries are not limited",
      async () => {
        const entry = (sessionKey: string | null) =>
          prisma.profitEntry.create({
            data: {
              characterId: character.id,
              profit: BigInt(300000),
              netProfit: BigInt(300000),
              preyCardsUsed: 0,
              boostsValue: 0,
              tibiaCoinValue: BigInt(0),
              sessionKey,
            },
          });
        await entry("solo-key");
        await assert.rejects(entry("solo-key"), (error: { code?: string }) => {
          assert.equal(error.code, "P2002");
          return true;
        });
        await entry(null);
        await entry(null);
        assert.equal(
          await prisma.profitEntry.count({
            where: { characterId: character.id },
          }),
          3,
        );
      },
    );
  } finally {
    await prisma.huntSession.deleteMany({
      where: { party: { createdBy: user.id } },
    });
    await prisma.party.deleteMany({ where: { createdBy: user.id } });
    await prisma.overlayConfig.deleteMany({ where: { userId: user.id } });
    await prisma.profitEntry.deleteMany({
      where: { characterId: character.id },
    });
    await prisma.character.delete({ where: { id: character.id } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
  }
});
