/**
 * Rules for joining two Character rows that turned out to be one character
 * under an old and a new name. The survivor keeps its id (and with it every
 * foreign key); the absorbed row's data moves onto it.
 *
 * Pure functions, so the job in merge-renamed-characters.ts stays a thin
 * layer of queries.
 */

export type SnapshotRef = {
  id: string;
  /** Cycle key, or null on legacy rows. */
  dateKey: string | null;
  /** Observation timestamp (ISO), the legacy key source. */
  date: string;
  observedAt: Date | null;
};

function cycleOf(row: SnapshotRef): string {
  // Legacy rows key by the UTC date of their run, like the backfill does.
  return row.dateKey ?? row.date.slice(0, 10);
}

function seenAt(row: SnapshotRef): number {
  return row.observedAt?.getTime() ?? Date.parse(row.date);
}

/**
 * Snapshots to delete before moving the absorbed history onto the survivor.
 * A cycle can hold one row per character, so where both rows have the same
 * cycle the newer observation wins (the survivor on a tie).
 */
export function snapshotsToDrop(
  survivor: SnapshotRef[],
  absorbed: SnapshotRef[],
): string[] {
  const survivorByCycle = new Map(survivor.map((row) => [cycleOf(row), row]));
  const drop: string[] = [];
  for (const row of absorbed) {
    const other = survivorByCycle.get(cycleOf(row));
    if (!other) continue;
    drop.push(seenAt(row) > seenAt(other) ? other.id : row.id);
  }
  return drop;
}

export type OwnershipFields = {
  userId: string | null;
  verified: boolean | null;
  verifiedAt: Date | null;
  lastTradedFlag: boolean | null;
  verificationAccountCreated: string | null;
  ownershipCheckedAt: Date | null;
  lapsedOwnerId: string | null;
  previousOwnerId: string | null;
};

/** Only the ownership columns, so a whole row can be passed in. */
function ownershipOf(row: OwnershipFields): OwnershipFields {
  return {
    userId: row.userId,
    verified: row.verified,
    verifiedAt: row.verifiedAt,
    lastTradedFlag: row.lastTradedFlag,
    verificationAccountCreated: row.verificationAccountCreated,
    ownershipCheckedAt: row.ownershipCheckedAt,
    lapsedOwnerId: row.lapsedOwnerId,
    previousOwnerId: row.previousOwnerId,
  };
}

/**
 * Ownership of the joined row. A verification under the new name is the
 * newer proof of control, so it wins. When that owner differs from whoever
 * held the old name, the old owner becomes the previous owner: their data
 * stays until the new owner clears it from the dashboard.
 */
export function mergedOwnership(
  survivor: OwnershipFields,
  absorbed: OwnershipFields,
): OwnershipFields {
  const absorbedOwns = Boolean(absorbed.verified && absorbed.userId);
  if (!absorbedOwns) return ownershipOf(survivor);

  const oldOwner = survivor.userId ?? survivor.lapsedOwnerId;
  return {
    ...ownershipOf(absorbed),
    previousOwnerId:
      oldOwner && oldOwner !== absorbed.userId
        ? oldOwner
        : (absorbed.previousOwnerId ?? survivor.previousOwnerId),
  };
}

export type ImageRef = { id: string; kind: string; storageKey: string | null };

/**
 * Photos to delete where both rows have one of the same kind (one per kind
 * is allowed). The owner's side keeps theirs.
 */
export function imagesToDrop(
  survivor: ImageRef[],
  absorbed: ImageRef[],
  keepAbsorbed: boolean,
): ImageRef[] {
  const survivorKinds = new Map(survivor.map((image) => [image.kind, image]));
  const drop: ImageRef[] = [];
  for (const image of absorbed) {
    const other = survivorKinds.get(image.kind);
    if (other) drop.push(keepAbsorbed ? other : image);
  }
  return drop;
}

export type RenameDecision =
  | { kind: "retry" }
  | { kind: "unchanged" }
  | {
      kind: "renamed";
      name: string;
      world: string;
      formerNames: string[];
    };

/**
 * What TibiaData says about a stored name. It answers an old name with the
 * character under its current name, listing the old one in former_names.
 */
export function decideRename(
  storedName: string,
  upstream:
    | {
        name: string;
        world: string;
        former_names?: string[] | null;
      }
    | null
    | "failed",
): RenameDecision {
  if (upstream === "failed") return { kind: "retry" };
  if (upstream === null) return { kind: "unchanged" };
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  if (same(upstream.name, storedName)) return { kind: "unchanged" };
  const formerNames = upstream.former_names ?? [];
  // Without the stored name among the former names this is not a rename we
  // can prove, so leave the row alone.
  if (!formerNames.some((former) => same(former, storedName))) {
    return { kind: "unchanged" };
  }
  return {
    kind: "renamed",
    name: upstream.name,
    world: upstream.world,
    formerNames,
  };
}

/** Former names of the joined row: every known old name, never the current one. */
export function joinFormerNames(
  currentName: string,
  ...lists: Array<readonly string[]>
): string[] {
  const current = currentName.toLowerCase();
  const seen = new Set<string>();
  const result: string[] = [];
  for (const name of lists.flat()) {
    const key = name.toLowerCase();
    if (key === current || seen.has(key)) continue;
    seen.add(key);
    result.push(name);
  }
  return result;
}
