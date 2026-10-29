import assert from "node:assert/strict";
import test from "node:test";
import { createSettingsGet, createSettingsPatch } from "./handler";

const patch = (body: unknown) =>
  new Request("http://test/api/companion/settings", {
    method: "PATCH",
    body: JSON.stringify(body),
  });

function setup({ characterCount = 1, overlayCount = 1 } = {}) {
  const calls: Record<string, unknown[]> = { character: [], overlay: [] };
  const deps = {
    db: {
      character: {
        updateMany: async (args: unknown) => {
          calls.character.push(args);
          return { count: characterCount };
        },
      },
      overlayConfig: {
        updateMany: async (args: unknown) => {
          calls.overlay.push(args);
          return { count: overlayCount };
        },
      },
    } as never,
    getUserId: async () => "user-1",
  };
  return { patch: createSettingsPatch(deps), calls };
}

test("settings require a signed-in user", async () => {
  const deps = { db: {} as never, getUserId: async () => null };
  assert.equal((await createSettingsGet(deps)()).status, 401);
  assert.equal(
    (await createSettingsPatch(deps)(patch({ alertsEnabled: true }))).status,
    401,
  );
});

test("settings read the owner's verified characters and overlay", async () => {
  const queries: Record<string, unknown> = {};
  const get = createSettingsGet({
    db: {
      character: {
        findMany: async (args: unknown) => {
          queries.character = args;
          return [
            {
              id: "c1",
              name: "Gui",
              timelineHiddenTypes: ["DEATH_PVE", "DEATH_PVP"],
            },
          ];
        },
      },
      overlayConfig: {
        findUnique: async () => ({
          alertsEnabled: true,
          alertTypes: ["LEVEL_UP"],
        }),
      },
    } as never,
    getUserId: async () => "user-1",
  });
  const body = await (await get()).json();
  assert.deepEqual(body.characters[0].timelineHiddenTypes, [
    "DEATH_PVE",
    "DEATH_PVP",
  ]);
  assert.deepEqual(body.overlay, {
    alertsEnabled: true,
    alertTypes: ["LEVEL_UP"],
  });
  assert.deepEqual((queries.character as { where: unknown }).where, {
    userId: "user-1",
    verified: true,
  });
});

test("hiding timeline types changes only the owner's verified character", async () => {
  const { patch: send, calls } = setup();
  const response = await send(
    patch({
      characterId: "c1",
      timelineHiddenTypes: ["DEATH_PVE", "DEATH_PVE"],
    }),
  );
  assert.equal(response.status, 204);
  assert.deepEqual(calls.character, [
    {
      where: { id: "c1", userId: "user-1", verified: true },
      data: { timelineHiddenTypes: ["DEATH_PVE"] },
    },
  ]);
});

test("a character the user does not own answers 404", async () => {
  const { patch: send } = setup({ characterCount: 0 });
  const response = await send(
    patch({ characterId: "c9", timelineHiddenTypes: [] }),
  );
  assert.equal(response.status, 404);
});

test("alert settings change the user's overlay", async () => {
  const { patch: send, calls } = setup();
  const response = await send(
    patch({ alertsEnabled: false, alertTypes: ["LEVEL_UP", "ACHIEVEMENT"] }),
  );
  assert.equal(response.status, 204);
  assert.deepEqual(calls.overlay, [
    {
      where: { userId: "user-1" },
      data: { alertsEnabled: false, alertTypes: ["LEVEL_UP", "ACHIEVEMENT"] },
    },
  ]);
});

test("without an overlay link alert settings answer 404", async () => {
  const { patch: send } = setup({ overlayCount: 0 });
  assert.equal((await send(patch({ alertsEnabled: true }))).status, 404);
});

test("unknown types, unknown fields and a timeline without a character are rejected", async () => {
  const { patch: send, calls } = setup();
  assert.equal((await send(patch({ alertTypes: ["HOTKEY"] }))).status, 400);
  assert.equal((await send(patch({ admin: true }))).status, 400);
  assert.equal(
    (await send(patch({ timelineHiddenTypes: ["DEATH_PVE"] }))).status,
    400,
  );
  assert.equal(calls.character.length + calls.overlay.length, 0);
});
