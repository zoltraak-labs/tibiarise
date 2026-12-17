import assert from "node:assert/strict";
import test from "node:test";
import { between, firstZoom, inside, overlaps, snap } from "./geometry.ts";

const other = { x: 100, y: 100, w: 70, h: 70 };

test("a mirror snaps to the nearest edge and shows where", () => {
  const near = snap({ x: 104, y: 300, w: 50, h: 50 }, [other], null, 7, 6);
  assert.deepEqual(near, { at: { x: 100, y: 300 }, guideX: 100, guideY: null });
});

test("it also sits beside another with a small gap", () => {
  const beside = snap({ x: 179, y: 102, w: 50, h: 70 }, [other], null, 7, 6);
  assert.deepEqual(beside.at, { x: 176, y: 100 });
});

test("out of reach it stays where the player put it", () => {
  const far = snap({ x: 400, y: 400, w: 50, h: 50 }, [other], null, 7, 6);
  assert.deepEqual(far, { at: { x: 400, y: 400 }, guideX: null, guideY: null });
});

test("it centres on the character", () => {
  const centred = snap(
    { x: 473, y: 900, w: 50, h: 50 },
    [],
    { x: 500, y: 500 },
    7,
    6,
  );
  assert.deepEqual(centred.at, { x: 475, y: 900 });
});

test("boxes are drawn in any direction, kept inside and compared", () => {
  assert.deepEqual(between({ x: 10, y: 20 }, { x: 4, y: 50 }), {
    x: 4,
    y: 20,
    w: 6,
    h: 30,
  });
  const screen = { x: 0, y: 0, w: 200, h: 200 };
  assert.deepEqual(inside({ x: -5, y: 190, w: 50, h: 50 }, screen), {
    x: 0,
    y: 150,
    w: 50,
    h: 50,
  });
  assert.equal(overlaps(other, { x: 170, y: 100, w: 5, h: 5 }), false);
  assert.equal(overlaps(other, { x: 169, y: 100, w: 5, h: 5 }), true);
  assert.equal(firstZoom({ x: 0, y: 0, w: 36, h: 36 }), 2);
  assert.equal(firstZoom({ x: 0, y: 0, w: 400, h: 36 }), 1);
});
