// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A leaf, and everything that is a leaf made over, as Goethe saw it in 1790: a petal, and the leaflet of a fern.
import { add, between, clamp, cross, dot, unit, type V } from '../silica/space';
import { type Hold, tip, type Tissue } from '../rooted/tissue';

/** What a point of a plant belongs to. Its `hue` is this number, and how far along the thing it is. */
export const ORGANS = { wood: 0, leaf: 1, petal: 2, heart: 3, thorn: 4, flesh: 5 } as const;
export const tinted = (organ: keyof typeof ORGANS, along: number): number => ORGANS[organ] + 0.02 + 0.94 * clamp(along);

export type Blade = {
  long: number; /** Half of its width, in metres. */ wide: number; peak: number; stalk: number; lobes: number; deep: number;
  droop: number; curl: number; fold: number; thick: number;
  /** How finely it is made, from 0 to 1. */
  fine: number;
};
export type Set = { base: V; way: V; /** Which way its upper side looks. */ up: V; born: number; hold: (u: number) => Hold };

/** Turned around an axis. */
export function around(v: V, k: V, a: number): V {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return add(add(add([0, 0, 0], v, c), cross(k, v), s), k, dot(k, v) * (1 - c));
}

/** The line down its middle: it sinks by its weight and winds up at its end, as a young fern does. */
export function midline({ long, droop, curl }: Pick<Blade, 'long' | 'droop' | 'curl'>, { base, way, up }: Set, steps: number): { at: V[]; side: V; up: V[] } {
  let d = way;
  let side = cross(d, up);
  side = Math.hypot(...side) < 0.05 ? unit(cross(d, [0.3, 0.2, 1])) : unit(side);
  const at = [base];
  const ups = [unit(cross(side, d))];
  for (let n = 0; n < steps; n++) {
    const u = (n + 0.5) / steps;
    d = around(d, side, (curl * 14 * u ** 4) / steps); // towards its upper side
    const level = Math.hypot(d[0], d[2]);
    d = unit(add(d, [0, -1, 0], (droop * (0.4 + 1.2 * u) * (0.35 + level) * (1 - clamp(curl * 2 * u * u))) / steps));
    at.push(add(at.at(-1)!, d, long / steps));
    ups.push(unit(cross(side, d)));
  }
  return { at, side, up: ups };
}

/** How wide it is along its length, from 0 to 1. */
function outline({ peak, lobes, deep, fine }: Blade, u: number): number {
  if (u <= 0 || u >= 1) return 0;
  const whole = (u / peak) ** (1.5 * peak) * ((1 - u) / (1 - peak)) ** (1.5 * (1 - peak));
  return whole * (lobes && fine > 0 ? 1 - deep * (0.5 + 0.5 * Math.cos(u * lobes * Math.PI * 2)) ** 1.5 : 1);
}

const rowsOf = ({ fine, lobes, curl }: Pick<Blade, 'fine' | 'lobes' | 'curl'>): number => Math.round(clamp(4 + 9 * fine + (fine > 0 ? lobes * 5 : 0) + curl * 22, 4, 52));
const colsOf = ({ fine }: Pick<Blade, 'fine'>): number => (fine > 0.35 ? 6 : 2);
/** How many triangles one takes. */
export const bladeWeight = (b: Pick<Blade, 'fine' | 'lobes' | 'curl'>): number => rowsOf(b) * colsOf(b) * 2;

export function blade(tissue: Tissue, b: Blade, set: Set, organ: 'leaf' | 'petal'): void {
  const rows = rowsOf(b);
  const { at, side, up } = midline(b, set, rows);
  const neck = b.stalk;
  const wide = (t: number): number => Math.max(b.wide * outline(b, (t - neck) / (1 - neck)), t < neck + 0.12 ? Math.min(b.wide * 0.3, b.long * 0.012) : 0);
  if (b.thick > 0.1) {
    // one that keeps water: round below and hollow above
    tissue.tube(at, {
      sides: 10, side, flat: b.thick, radius: (t) => wide(t) + b.wide * 0.05 * tip(t, 0.1), born: (t) => set.born + 0.12 * t, hold: set.hold, hue: (t) => tinted('flesh', t), mark: (_, turn) => 0.02 + 0.96 * (0.5 + 0.5 * Math.cos(turn * Math.PI * 2)),
    });
    return;
  }
  const cols = colsOf(b);
  const first = tissue.points;
  at.forEach((p, j) => {
    const t = j / rows;
    const w = wide(t);
    const hold = set.hold(t);
    for (let k = 0; k <= cols; k++) {
      const x = (2 * k) / cols - 1;
      const high = w * (b.fold * (Math.abs(x) - 0.3 * x * x) + 0.1 * b.fine * x * x * Math.sin(t * 17 + (x > 0 ? 1 : 0)));
      tissue.point(add(add(p, side, x * w), up[j]!, high), j ? between(set.base, p, 0.25) : p, hold, tinted(organ, t), 0.02 + 0.48 * (x + 1), set.born + 0.12 * t);
      if (j === rows || k === cols) continue;
      const i = first + j * (cols + 1) + k;
      tissue.triangle(i, i + 1, i + cols + 1);
      tissue.triangle(i + 1, i + cols + 2, i + cols + 1);
    }
  });
}

/** A leaf made of many, in pairs along a stalk. */
export function feather(tissue: Tissue, b: Blade, pairs: number, set: Set, organ: 'leaf' | 'petal' = 'leaf'): void {
  const steps = Math.round(16 + 26 * clamp(b.curl));
  const { at, side, up } = midline(b, set, steps);
  const thin = b.long * 0.011;
  tissue.tube(at, { sides: 5, radius: (t) => thin * (1 - 0.75 * t) * tip(t, 0.03), born: (t) => set.born + 0.14 * t, hold: set.hold, hue: (t) => tinted('wood', 0.75 + 0.25 * t) });
  for (let k = 0; k < pairs; k++) {
    const u = b.stalk + (1 - b.stalk) * ((k + 0.6) / pairs);
    const x = u * steps;
    const i = Math.min(steps - 1, Math.floor(x));
    const p = between(at[i]!, at[i + 1]!, x - i);
    const ahead = unit(add(at[i + 1]!, at[i]!, -1));
    const long = b.wide * 2.1 * Math.max(0.08, outline({ ...b, lobes: 0 }, clamp((u - b.stalk) / (1 - b.stalk), 0.03, 0.985))) * (1 - 0.35 * clamp(b.curl * u ** 3));
    for (const s of [-1, 1]) {
      const way = unit(add(add(add([0, 0, 0], side, s), ahead, 0.45 + 0.5 * u), up[i]!, b.fold * 0.7));
      const gap = (b.long / pairs) * 0.52;
      blade(tissue, { long, wide: Math.min(gap * 0.8, long * 0.3), peak: 0.3, stalk: 0, lobes: b.fine > 0.5 && b.lobes > 2 && long > 0.12 ? 3 : 0, deep: b.deep * 0.6, droop: 0.35 * clamp(b.droop, 0, 1), curl: 0, fold: 0.25, thick: 0, fine: pairs > 9 ? 0 : 0.5 * b.fine }, { base: p, way, up: up[i]!, born: set.born + 0.14 * u + 0.03, hold: () => set.hold(u) }, organ);
    }
  }
}
