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

const [HANG, CALL] = [62, 112]; // how far a strand hangs, and what is said at the foot of the page
/** What came home: from Life back to the images, under all that is written below the parts (`lows`), or along the left edge of a
 * narrow screen. */
export function strand([images, creature, island, life]: Spot[], lows: number[], tall: number, narrow: boolean): string {
  if (narrow) {
    const [x, y] = [life!.x - life!.size * 0.42, life!.y + life!.size * 0.3];
    return `M${x} ${y}C16 ${y} 16 ${y - 60} 16 ${(y + images!.y) / 2}S14 ${images!.y} ${Math.max(4, images!.x - images!.size / 2 - 4)} ${images!.y}`;
  }
  const low = Math.max(...lows.slice(0, 4));
  const deep = Math.max(low + 20, Math.min(low + HANG, tall - CALL));
  const to = lows[0]! + 14;
  return `M${life!.x} ${lows[3]! + 14}C${life!.x} ${deep} ${island!.x + 80} ${deep} ${island!.x} ${deep}S${creature!.x} ${deep + 12} ${(creature!.x + images!.x) / 2 + 20} ${deep}S${images!.x} ${(to + deep) / 2 + 10} ${images!.x} ${to}`;
}

/** The stem from one to the next. */
export function stem(a: Spot, b: Spot, narrow: boolean): string {
  const [x, y] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
  return narrow ? `M${a.x} ${a.y}C${a.x} ${y + 30} ${b.x} ${y - 30} ${b.x} ${b.y}` : `M${a.x} ${a.y}C${x + 20} ${a.y} ${x - 20} ${b.y} ${b.x} ${b.y}`;
}
