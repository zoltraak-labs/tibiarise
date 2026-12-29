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
    "https://example.test/v5/worlds",
  );
  assert.equal(
    tibiaDataEndpoint.highscores("Open PvP", 2, "https://example.test/v4"),
    "https://example.test/v5/highscores/Open%20PvP/experience/all/2",
  );
});

test("TibiaData endpoints use v5 when no base URL is configured", () => {
  assert.equal(
    tibiaDataEndpoint.worlds(),
    "https://api.tibiadata.com/v5/worlds",
  );
  assert.equal(
    tibiaDataEndpoint.highscores("Antica", 1),
    "https://api.tibiadata.com/v5/highscores/Antica/experience/all/1",
  );
});

test("TibiaData endpoints only rewrite a base URL that ends in /v4", () => {
  assert.equal(
    tibiaDataEndpoint.worlds("https://example.test/v5"),
    "https://example.test/v5/worlds",
  );
  assert.equal(
    tibiaDataEndpoint.worlds("http://127.0.0.1:9/disabled"),
    "http://127.0.0.1:9/disabled/worlds",
  );
});
