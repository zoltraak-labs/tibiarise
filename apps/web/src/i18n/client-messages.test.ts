import assert from "node:assert/strict";
import test from "node:test";
import type { AbstractIntlMessages } from "next-intl";
import catalog from "../../dictionaries/en.json";
import {
  CHARACTER_CLIENT_MESSAGES,
  OMIT_FROM_PRIVATE,
  omitMessages,
  pickMessages,
} from "./client-messages";

const en = catalog as unknown as AbstractIntlMessages;

test("pickMessages keeps only the listed paths", () => {
  const messages = {
    A: { x: "1", y: { z: "2" } },
    B: { b: "3" },
    C: "4",
  };
  assert.deepEqual(pickMessages(messages, ["A.y", "C", "Missing.key"]), {
    A: { y: { z: "2" } },
    C: "4",
  });
});

test("every character-page path exists in the catalog", () => {
  const picked = pickMessages(en, CHARACTER_CLIENT_MESSAGES);
  for (const path of CHARACTER_CLIENT_MESSAGES) {
    let node: unknown = picked;
    for (const key of path.split(".")) {
      node = (node as Record<string, unknown> | undefined)?.[key];
    }
    assert.notEqual(node, undefined, path);
  }
  // The point of the slice: far smaller than the full catalog.
  assert.ok(JSON.stringify(picked).length < JSON.stringify(en).length / 2);
});

test("account pages keep the split table the party page reads", () => {
  const sent = omitMessages(en, OMIT_FROM_PRIVATE) as unknown as typeof catalog;
  assert.deepEqual(
    sent.LootSplitPage.form.result.breakdown,
    catalog.LootSplitPage.form.result.breakdown,
  );
});
