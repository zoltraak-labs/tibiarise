/** The editor's arithmetic. All in physical pixels of the covered screen. */

export type Point = { x: number; y: number };
export type Box = { x: number; y: number; w: number; h: number };

/** Smallest crop side the app accepts (`MIN_SIDE` in core/mirror/model.rs). */
export const MIN_SIDE = 8;

export function between(a: Point, b: Point): Box {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
  };
}

export function around(center: Point, w: number, h = w): Box {
  return { x: center.x - w / 2, y: center.y - h / 2, w, h };
}

export function contains(box: Box, point: Point, margin = 0): boolean {
  return (
    point.x >= box.x - margin &&
    point.x <= box.x + box.w + margin &&
    point.y >= box.y - margin &&
    point.y <= box.y + box.h + margin
  );
}

export function overlaps(a: Box, b: Box): boolean {
  return (
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
  );
}

/** Moves a box so it stays inside another, as far as it fits. */
export function inside(box: Box, limits: Box): Box {
  const clamp = (at: number, size: number, from: number, length: number) =>
    Math.max(from, Math.min(at, from + length - size));
  return {
    ...box,
    x: clamp(box.x, box.w, limits.x, limits.w),
    y: clamp(box.y, box.h, limits.y, limits.h),
  };
}

export function rounded(box: Box): Box {
  return {
    x: Math.round(box.x),
    y: Math.round(box.y),
    w: Math.round(box.w),
    h: Math.round(box.h),
  };
}

/** How much a new mirror is enlarged: small icons more than wide bars. */
export function firstZoom(crop: Box): number {
  const side = Math.max(crop.w, crop.h);
  if (side < 60) return 2;
  return side < 260 ? 1.5 : 1;
}

export type Snapped = {
  at: Point;
  guideX: number | null;
  guideY: number | null;
};

/**
 * Lines a box up with the others: edges with edges, centre with centre, or
 * side by side with a small gap. `center` is an extra point to centre on.
 */
export function snap(
  box: Box,
  others: Box[],
  center: Point | null,
  reach: number,
  gap: number,
): Snapped {
  const axis = (
    at: number,
    size: number,
    spans: [number, number][],
    middle: number | null,
  ) => {
    let best: { move: number; line: number } | null = null;
    const offer = (line: number, edge: number) => {
      const move = line - edge;
      if (Math.abs(move) > reach) return;
      if (!best || Math.abs(move) < Math.abs(best.move)) best = { move, line };
    };
    for (const [from, length] of spans) {
      for (const line of [from, from + length]) {
        offer(line, at);
        offer(line, at + size);
      }
      offer(from + length / 2, at + size / 2);
      offer(from + length + gap, at);
      offer(from - gap, at + size);
    }
    if (middle !== null) offer(middle, at + size / 2);
    return best as { move: number; line: number } | null;
  };
  const x = axis(
    box.x,
    box.w,
    others.map((other) => [other.x, other.w]),
    center?.x ?? null,
  );
  const y = axis(
    box.y,
    box.h,
    others.map((other) => [other.y, other.h]),
    center?.y ?? null,
  );
  return {
    at: { x: box.x + (x?.move ?? 0), y: box.y + (y?.move ?? 0) },
    guideX: x?.line ?? null,
    guideY: y?.line ?? null,
  };
}
