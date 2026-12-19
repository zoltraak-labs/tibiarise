import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { classifyRequestError, isTimeoutError } from "./request-failure";
import { HttpResponseError } from "./request-policy";

describe("classifyRequestError", () => {
  it("records the HTTP status of a response error", () => {
    assert.deepEqual(
      classifyRequestError(
        new HttpResponseError({ status: 502, statusText: "Bad Gateway" }),
      ),
      { kind: "http", status: 502 },
    );
  });

  it("classifies AbortSignal timeouts without a status", () => {
    const timeout = new Error("The operation was aborted due to timeout");
    timeout.name = "TimeoutError";
    assert.equal(isTimeoutError(timeout), true);
    assert.deepEqual(classifyRequestError(timeout), { kind: "timeout" });
  });

  it("classifies abort errors as timeouts", () => {
    const abort = new Error("This operation was aborted");
    abort.name = "AbortError";
    assert.deepEqual(classifyRequestError(abort), { kind: "timeout" });
  });

  it("classifies other failures as network errors", () => {
    assert.deepEqual(classifyRequestError(new Error("fetch failed")), {
      kind: "network",
    });
  });
});
