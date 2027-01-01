// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The shape of the island, where things grow on it, and where a person can walk. Nothing here draws.

export const HALF = 110; // metres from the middle to the edge of the sea bed
const CELLS = 440;
const EYE = 1.7;
const WADE = 0.9; // how deep a person goes into the water
const STEEP = 1.25; // metres up for each metre forward

export type Spot = { x: number; z: number };
/** One with a `top` is swum over. */
export type Obstacle = Spot & { r: number; top?: number };
/** A value from 0 to 1 at any place of an image, whose middle is at 0, 0 and whose edges are at -1 and 1. */
export type Field = (x: number, y: number) => number;

/** Chance that is the same at every visit. */
export function chance(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Where chance starts for something new: a creature, or a land. */
export const SEEDS = 1e9;
export const anySeed = (): number => Math.floor(Math.random() * SEEDS);

export const smooth = (from: number, to: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

export type Site = Spot & { r: number; h: number };
/** Places made level for what stands there: where, how wide, how high. */
export type Sites = Readonly<Record<'landing' | 'summit' | 'grove' | 'meadow' | 'cove', Site>>;
export type Plan = {
  sites: Sites;
  /** The gateway above the beach. */
  gate: Spot & { turn: number };
  /** Which way someone who lands looks: 0 is north. */
  facing: number;
  /** Metres from the middle to where the last grass can be, and between which the coast runs. */
  wide: number;
  coast: readonly [from: number, to: number];
  paths: readonly (readonly Spot[])[];
  /** Metres above the sea where sand gives way to grass. */
  dry: number;
};

/** How high the ground is, so many metres from the shore, where hills would be so high. They begin where the beach ends. */
export function rise(inland: number, hill: number, [beach, full]: readonly [number, number], [step, sharp]: readonly [number, number]): number {
  const h = (inland < 0 ? -9 * smooth(0, 42, -inland) - 0.06 * Math.min(-inland, 8) : 1.5 * smooth(0, 16, inland)) + smooth(beach, full, inland) * (1.5 + hill);
  // steps in the rock, as in the strata it wears
  const at = h / step;
  const ledge = (Math.floor(at) + smooth(0.32, 0.95, at - Math.floor(at))) * step;
  return mix(h, ledge, sharp * smooth(2.5, 7, h));
}

export function level(h: number, x: number, z: number, sites: readonly Site[]): number {
  for (const s of sites) h = mix(s.h, h, smooth(s.r * 0.7, s.r * 1.75, Math.hypot(x - s.x, z - s.z)));
  return h;
}

export class Land {
  static readonly cells = CELLS;

  constructor(readonly heights: Float32Array, readonly plan: Plan) {}

  static of(height: (x: number, z: number) => number, plan: Plan): Land {
    const at = (i: number): number => ((i / CELLS) * 2 - 1) * HALF;
    return new Land(Float32Array.from({ length: (CELLS + 1) ** 2 }, (_, k) => height(at(k % (CELLS + 1)), at(Math.floor(k / (CELLS + 1))))), plan);
  }

  /** How high the ground is. */
  height(x: number, z: number): number {
    const [u, v] = [x, z].map((w) => Math.min(CELLS - 1e-4, Math.max(0, ((w / HALF + 1) / 2) * CELLS))) as [number, number];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const at = (a: number, b: number): number => this.heights[(j + b) * (CELLS + 1) + i + a]!;
    return mix(mix(at(0, 0), at(1, 0), u - i), mix(at(0, 1), at(1, 1), u - i), v - j);
  }

  /** Metres up for each metre along, at the steepest. */
  slope(x: number, z: number, reach = 0.6): number {
    return Math.hypot(this.height(x + reach, z) - this.height(x - reach, z), this.height(x, z + reach) - this.height(x, z - reach)) / (2 * reach);
  }

  /** The height of the eyes, for someone standing or wading here. */
  eye = ({ x, z }: Spot): number => Math.max(this.height(x, z), -WADE) + EYE;

  /** Whether a person can go from one place to another a step away. */
  open(from: Spot, to: Spot, obstacles: readonly Obstacle[]): boolean {
    const h = this.height(to.x, to.z);
    const was = this.height(from.x, from.z);
    // whoever is already too deep, or inside something, can always come out
    if (h < -WADE && h < was) return false;
    if (h - was > STEEP * Math.hypot(to.x - from.x, to.z - from.z)) return false;
    return !obstacles.some((o) => Math.hypot(to.x - o.x, to.z - o.z) < o.r && Math.hypot(to.x - o.x, to.z - o.z) < Math.hypot(from.x - o.x, from.z - o.z));
  }

  /** One step, sliding along whatever is in the way. */
  walk(from: Spot, dx: number, dz: number, obstacles: readonly Obstacle[]): Spot {
    for (const [x, z] of [[dx, dz], [dx, 0], [0, dz]] as const) {
      const to = { x: from.x + x, z: from.z + z };
      if ((x || z) && this.open(from, to, obstacles)) return to;
    }
    return from;
  }
}

export type Wish = { many: number; low: number; high: number; steep: number; apart: number; near?: { x: number; z: number; r: number }; from?: number };

/** Places for things of one kind, where they like to grow and with room around them. */
export function settle(land: Land, wish: Wish, random: () => number, taken: Obstacle[]): Spot[] {
  const found: Spot[] = [];
  for (let tries = wish.many * 60; tries > 0 && found.length < wish.many; tries--) {
    const a = random() * Math.PI * 2;
    const { x: cx, z: cz, r } = wish.near ?? { x: 0, z: 0, r: 80 };
    const d = Math.max(wish.from ?? 0, Math.sqrt(random()) * r);
    const [x, z] = [cx + Math.cos(a) * d, cz + Math.sin(a) * d];
    const h = land.height(x, z);
    if (h < wish.low || h > wish.high || land.slope(x, z) > wish.steep) continue;
    if (taken.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + wish.apart)) continue;
    found.push({ x, z });
    taken.push({ x, z, r: wish.apart });
  }
  return found;
}
