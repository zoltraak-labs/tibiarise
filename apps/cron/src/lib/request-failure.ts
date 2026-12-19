import { HttpResponseError } from "./request-policy";

/** Safe, non-sensitive summary of why a TibiaData request failed. */
export type RequestFailure = {
  kind: "http" | "timeout" | "network";
  status?: number;
};

export function isTimeoutError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const name = "name" in error ? String(error.name) : "";
  if (name === "TimeoutError" || name === "AbortError") return true;
  if ("cause" in error && error.cause !== error) {
    return isTimeoutError(error.cause);
  }
  return false;
}

export function classifyRequestError(error: unknown): RequestFailure {
  if (error instanceof HttpResponseError) {
    return { kind: "http", status: error.status };
  }
  if (isTimeoutError(error)) {
    return { kind: "timeout" };
  }
  return { kind: "network" };
}
