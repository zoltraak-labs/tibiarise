import assert from "node:assert/strict";
import test from "node:test";
import {
  HttpResponseError,
  isRetryableRequestError,
  retryAfterMilliseconds,
  retryDelayMilliseconds,
} from "./request-policy";

test("only transient HTTP responses are retryable", () => {
  assert.equal(
    isRetryableRequestError(
      new HttpResponseError({ status: 429, statusText: "Busy" }),
    ),
    true,
  );
  assert.equal(
    isRetryableRequestError(
      new HttpResponseError({ status: 503, statusText: "Down" }),
    ),
    true,
  );
  assert.equal(
    isRetryableRequestError(
      new HttpResponseError({ status: 404, statusText: "Missing" }),
    ),
    false,
  );
  assert.equal(isRetryableRequestError(new Error("network failure")), true);
});

test("Retry-After supports seconds and HTTP dates", () => {
  assert.equal(retryAfterMilliseconds("5", 0), 5000);
  assert.equal(
    retryAfterMilliseconds("Thu, 01 Jan 1970 00:00:05 GMT", 0),
    5000,
  );
});

test("exponential retry delay uses full jitter and a ceiling", () => {
  assert.equal(
    retryDelayMilliseconds({
      attempt: 2,
      baseDelayMs: 1000,
      maxDelayMs: 15000,
      random: () => 0.5,
    }),
    2000,
  );
  assert.equal(
    retryDelayMilliseconds({
      attempt: 10,
      baseDelayMs: 1000,
      maxDelayMs: 15000,
      random: () => 0.5,
    }),
    7500,
  );
});
