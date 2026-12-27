// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// How the parts of Imogene are laid out where it opens: along a wave on a wide screen, down a winding stem on a narrow one.
export type Spot = { x: number; y: number; size: number };

const NARROW = 760;
const WAVE = [0.49, 0.32]; // how far down a wide screen, one after the other
const [EDGE, GREW, SMALL] = [0.118, 1.22, 0.94];
const [ROW, TOP] = [172, 96]; // on a narrow screen, in pixels

/** Where each of `many` is, the one of the next step being larger. */
export function spots(width: number, height: number, on: number, many = 5): { at: Spot[]; tall: number; narrow: boolean } {
  const all = Array.from({ length: many }, (_, k) => k);
  if (width < NARROW) return { narrow: true, tall: TOP + ROW * many - 60, at: all.map((k) => ({ x: width * (k % 2 ? 0.76 : 0.24), y: TOP + k * ROW, size: k === on ? 158 : 132 })) };
  const base = Math.min(width * 0.175, height * 0.37);
  const between = (1 - 2 * EDGE) / (many - 1);
  return { narrow: false, tall: height, at: all.map((k) => ({ x: width * (EDGE + k * between), y: height * WAVE[k % 2]!, size: base * (k === on ? GREW : SMALL) })) };
}

/** The stem from one to the next. */
export function stem(a: Spot, b: Spot, narrow: boolean): string {
  const [x, y] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
  return narrow ? `M${a.x} ${a.y}C${a.x} ${y + 30} ${b.x} ${y - 30} ${b.x} ${b.y}` : `M${a.x} ${a.y}C${x + 20} ${a.y} ${x - 20} ${b.y} ${b.x} ${b.y}`;
}
