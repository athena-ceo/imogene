// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Where some stand side by side, so that each is seen whole, a cactus next to a tree.
type Point = { x: number; y: number; z: number };
type Box = { min: Point; max: Point };

const GAP = 0.16; // between two, as a share of the widest
const LEAST = 0.2; // metres either side of the smallest

/** The young stand between their parents, or after the only one. `narrow`: in two rows, the first of them in front. For each, how far
 * right and how far to the front. */
export function abreast(boxes: readonly Box[], size: number, narrow: boolean): { spots: [right: number, front: number][]; across: number; deep: number; tall: number } {
  // a body is seen a little from the side
  const half = boxes.map(({ min, max }) => Math.max(0.52 * (max.x - min.x), 0.45 * (max.z - min.z), LEAST) * size);
  const off = boxes.map(({ min, max }) => ((max.x + min.x) / 2) * size);
  const widest = Math.max(...half);
  const all = boxes.map((_, i) => i);
  const rows = !narrow ? [all] : boxes.length > 4 ? [all.slice(1, -1), [0, all.length - 1]] : [all.slice(0, 2), all.slice(2)];
  const tall = Math.max(...boxes.map((b) => b.max.y)) * size;
  const deep = (rows.length - 1) * Math.max(widest * 1.7 + 0.3, tall * 1.1); // seen from above, the front row leaves the other in sight
  const spots: [number, number][] = [];
  let across = 0;
  rows.forEach((row, n) => {
    const room = row.reduce((sum, i) => sum + 2 * half[i]!, 0) + GAP * widest * (row.length - 1);
    let x = -room / 2;
    for (const i of row) {
      spots[i] = [x + half[i]! - off[i]!, deep * (0.5 - n)];
      x += 2 * half[i]! + GAP * widest;
    }
    across = Math.max(across, room);
  });
  return { spots, across, deep, tall };
}
