import type { PartyAccessResult } from "@/domains/party-tracking/authenticated-party";

// A thrown Server Action error reaches the browser as an HTTP 500, which turns
// every expected outcome — no session, wrong party, stale id, bad input — into
// a logged server fault. Party actions return those outcomes instead, and only
// genuine faults are left to throw.
//
// Codes mirror the ones the /api/party-manager routes already return, so both
// entry points speak the same vocabulary.
export type PartyActionErrorCode =
  | "UNAUTHORIZED"
  | "USER_NOT_FOUND"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "INVALID_INVITE"
  | "ALREADY_MEMBER"
  | "PARTY_FULL"
  | "CONFLICT";

export type PartyActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: PartyActionErrorCode };

export function partyActionOk<T>(data: T): PartyActionResult<T> {
  return { ok: true, data };
}

export function partyActionFailure<T>(
  code: PartyActionErrorCode,
): PartyActionResult<T> {
  return { ok: false, code };
}

export function partyAccessFailure<T>(
  access: Extract<PartyAccessResult, { allowed: false }>,
): PartyActionResult<T> {
  if (access.status === 401) return partyActionFailure("UNAUTHORIZED");
  if (access.status === 403) return partyActionFailure("FORBIDDEN");
  return partyActionFailure("USER_NOT_FOUND");
}
