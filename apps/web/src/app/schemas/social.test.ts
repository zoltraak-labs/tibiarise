import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { socialSettingsSchema } from "./social";

const base = {
  followAsCharacterId: null,
  links: {},
  showOtherCharacters: false,
  showFollowing: false,
  showFollowers: false,
  characters: [],
};

describe("social settings schema", () => {
  it("cleans usernames and keeps only the handle", () => {
    const parsed = socialSettingsSchema.parse({
      ...base,
      links: { twitch: "https://twitch.tv/gitlherme", youtube: "@gui" },
    });
    assert.equal(parsed.links.twitch, "gitlherme");
    assert.equal(parsed.links.youtube, "gui");
  });

  it("rejects links to other sites and reports the field", () => {
    const result = socialSettingsSchema.safeParse({
      ...base,
      links: { twitch: "https://evil.example/gui" },
    });
    assert.equal(result.success, false);
    assert.equal(result.error?.issues[0].path[1], "twitch");
  });
});
