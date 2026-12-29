export type LiveCharacterLookup =
  | {
      status: "found";
      name: string;
      level: number;
      world: string;
      /** Missing in answers cached before this field existed. */
      vocation?: string;
    }
  | { status: "missing" }
  | { status: "unavailable" };
