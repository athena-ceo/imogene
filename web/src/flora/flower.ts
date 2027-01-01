// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Flowers, alone or on rays, and fruit. Seeds stand in the order Helmut Vogel described in 1979: each a golden angle from the last.
import type { Chance } from '../creatures/exact';
import { add, clamp, unit, type V } from '../silica/space';
import { type Hold, smoothly, tip, type Tissue } from '../rooted/tissue';
import { aside, GOLDEN, UP } from './frame';
import type { Genes } from './genome';
import { blade, tinted } from './leaf';

const TURN = Math.PI * 2;
const SUNWARDS: V = [-0.2, 0, 0.98]; // a flower that bends does so towards the sun, as a young sunflower does
export type Where = { at: V; way: V; /** 1 is full size. */ size: number; /** 1 is wide open. */ open: number; born: number; hold: Hold; /** How many others are on this plant. */ others: number };

export function flower(tissue: Tissue, g: Genes['flower'], w: Where): void {
  const long = g.petal * w.size;
  const heart = Math.min(g.heart * w.size, long * 2 + 0.05);
  const hold = (): Hold => w.hold;
  const fine = clamp(1.1 - w.others / 14, 0, 1);
  const top = add(w.at, w.way, heart * g.dome);
  // what carries the seeds
  tissue.tube(smoothly([add(w.at, w.way, -heart * 0.5), w.at, add(w.at, w.way, heart * g.dome * 0.6), top], fine > 0.4 ? 12 : 6), {
    sides: fine > 0.4 ? 18 : 7, radius: (t) => heart * (t < 0.33 ? 0.35 + 0.65 * (t * 3) ** 0.6 : Math.sqrt(Math.max(0, 1 - ((t - 0.33) / 0.67) ** 2))), born: () => w.born, hold, hue: (t) => tinted('heart', t * 0.45),
  });
  const seeds = Math.round(g.seeds * clamp(1.15 - w.others / 9, 0, 1));
  for (let k = 0; k < seeds; k++) {
    const r = Math.sqrt((k + 0.5) / seeds);
    const out = aside(w.way, Math.PI / 2, k * GOLDEN);
    const p = add(add(w.at, out, heart * r * 0.97), w.way, heart * g.dome * (0.05 + 0.95 * Math.sqrt(1 - r * r * 0.96)));
    const s = heart * 0.95 * Math.sqrt(Math.PI / seeds) * 0.52;
    const way = unit(add(w.way, out, r * 0.9));
    tissue.tube([add(p, way, -s), add(p, way, s * 0.7), add(p, way, s * 1.6)], { sides: 5, radius: (t) => s * (t < 0.9 ? 1 : 0.1), born: () => w.born + 0.05 + 0.05 * r, hold, hue: () => tinted('heart', 0.55 + 0.45 * (1 - r)) });
  }
  const rows = w.others > 14 ? 1 : g.rows;
  const many = w.others > 30 ? Math.min(6, g.petals) : g.petals;
  for (let row = 0; row < rows; row++)
    for (let k = 0; k < many; k++) {
      const turn = ((k + row * 0.5) / many) * TURN;
      const shut = clamp(g.cup + (1 - w.open) * (1 - g.cup) + 0.13 * row);
      const angle = 1.75 - 1.6 * shut;
      const way = aside(w.way, angle, turn);
      const base = add(add(w.at, aside(w.way, Math.PI / 2, turn), heart * (0.9 - 0.12 * row)), w.way, heart * 0.08 * row);
      const mine = long * (1 - 0.13 * row);
      // it opens by leaning away from the middle, and rolls in or out at its end
      blade(tissue, { long: mine, wide: mine * g.broad * 0.5, peak: g.point, stalk: 0, lobes: 0, deep: 0, droop: 0.15 * (1 - shut), curl: 0, fold: 0.35 * g.cup + 0.12, thick: 0, fine: fine * 0.9 }, { base, way: unit(add(way, w.way, 0.25 * g.roll)), up: unit(add(w.way, way, -0.3)), born: w.born + 0.04 + 0.03 * row, hold }, 'petal');
    }
}

/** Whatever a tip ends in: one flower, or many on rays. */
export function ending(tissue: Tissue, g: Genes['flower'], w: Where, c: Chance, thin: number): void {
  const way = g.nod ? unit(add(add(w.way, SUNWARDS, Math.tan(Math.min(1.2, g.nod)) * 0.8), [c() - 0.5, 0, c() - 0.5], 0.5 * g.nod)) : w.way;
  const neck = add(w.at, unit(add(w.way, way)), g.nod * g.petal * 0.4);
  if (g.nod > 0.15) tissue.tube(smoothly([w.at, add(w.at, w.way, g.nod * g.petal * 0.22), neck], 6), { sides: 6, radius: () => thin, born: () => w.born, hold: () => w.hold, hue: () => tinted('wood', 1) });
  const at = g.nod > 0.15 ? neck : w.at;
  if (g.rays < 3) return flower(tissue, g, { ...w, at, way });
  const rays = Math.max(3, Math.round(g.rays / Math.sqrt(w.others + 1)));
  for (let k = 0; k < rays; k++) {
    const r = Math.sqrt((k + 0.5) / rays);
    const out = aside(way, 1.35 * r, k * GOLDEN);
    const long = g.ray * w.size * (0.9 + 0.2 * c());
    const end = add(at, out, long);
    const bend = add(add(at, out, long * 0.5), way, long * 0.1 * r);
    const hold: Hold = { ...w.hold, base: at, along: 0.5 };
    tissue.tube(smoothly([at, bend, end], 6), { sides: 4, radius: () => Math.max(0.003, thin * 0.35), born: (t) => w.born + 0.06 * t, hold: (t) => ({ ...hold, along: 0.5 * t }), hue: () => tinted('wood', 1) });
    flower(tissue, g, { ...w, at: end, way: unit(add(out, way, 0.3)), size: w.size, born: w.born + 0.07, hold, others: rays * (w.others + 1) });
  }
}

/** A fruit that hangs by its own stalk. */
export function fruit(tissue: Tissue, r: number, at: V, out: V, born: number, foot: V, up: number): void {
  const way = unit(add(out, UP, -0.9));
  const hang = add(at, way, r * 1.6);
  const hold: Hold = { foot, up, base: at, along: 0.5 };
  tissue.tube([at, add(at, way, r), hang], { sides: 4, radius: () => Math.max(0.004, r * 0.1), born: () => born, hold: () => hold, hue: () => tinted('wood', 0.9) });
  tissue.tube(smoothly([hang, add(hang, [0, -r, 0]), add(hang, [0, -2.1 * r, 0])], 9), { sides: 10, radius: (t) => r * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) * (1 + 0.15 * t) * tip(t, 0.02), born: () => born + 0.05, hold: () => hold, hue: (t) => tinted('heart', 0.5 + 0.5 * t) });
}
