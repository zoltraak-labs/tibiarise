import assert from "node:assert/strict";
import test from "node:test";
import { tibiaDataEndpoint } from "./index";

test("TibiaData endpoints encode domain identifiers and normalize the base URL", () => {
  assert.equal(
    tibiaDataEndpoint.character("Knight Name", "https://example.test/v4/"),
    "https://example.test/v5/character/Knight%20Name",
  );
  assert.equal(
    tibiaDataEndpoint.character("Knight Name"),
    "https://api.tibiadata.com/v5/character/Knight%20Name",
  );
  assert.equal(
    tibiaDataEndpoint.worlds("https://example.test/v4/"),
    "https://example.test/v4/worlds",
  );
  assert.equal(
    tibiaDataEndpoint.highscores("Open PvP", 2, "https://example.test/v4"),
    "https://example.test/v4/highscores/Open%20PvP/experience/all/2",
  );
});
