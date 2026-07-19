import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getTibiaCoinValue } from "./tibia-coin-prices";

function response(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() {
      return body;
    },
  };
}

describe("Tibia Coin prices", () => {
  it("returns the validated world sell average", async () => {
    const value = await getTibiaCoinValue("Antica", async () =>
      response({
        prices: [{ world_name: "antica", sell_average_price: 42_000 }],
      }),
    );

    assert.equal(value, 42_000);
  });

  it("rejects non-success HTTP responses", async () => {
    const errors: unknown[] = [];
    const value = await getTibiaCoinValue(
      "Antica",
      async () => response({}, 503),
      (...args) => errors.push(args),
    );

    assert.equal(value, null);
    assert.equal(errors.length, 1);
  });

  it("rejects malformed price payloads", async () => {
    const errors: unknown[] = [];
    const value = await getTibiaCoinValue(
      "Antica",
      async () => response({ prices: "invalid" }),
      (...args) => errors.push(args),
    );

    assert.equal(value, null);
    assert.equal(errors.length, 1);
  });
});
