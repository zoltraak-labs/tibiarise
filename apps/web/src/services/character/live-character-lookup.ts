export type LiveCharacterLookup =
  | { status: "found"; name: string; level: number; world: string }
  | { status: "missing" }
  | { status: "unavailable" };
