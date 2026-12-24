// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The shape of the island, where things grow on it, and where a person can walk. Nothing here draws.

export const HALF = 110; // metres from the middle to the edge of the sea bed
const CELLS = 440;
const EYE = 1.7;
const WADE = 0.9; // how deep a person goes into the water
const STEEP = 1.25; // metres up for each metre forward

export type Spot = { x: number; z: number };
export type Obstacle = Spot & { r: number };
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

export const smooth = (from: number, to: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const bump = (x: number, z: number, cx: number, cz: number, wide: number): number => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (wide * wide));

/** Places made level for what stands there: where, how wide, how high. */
export const SITES = {
  landing: { x: 4, z: 58, r: 9, h: 1.1 },
  summit: { x: -8, z: -16, r: 13, h: 21 },
  grove: { x: -38, z: 12, r: 15, h: 5.5 },
  meadow: { x: 24, z: 14, r: 19, h: 5 },
  cove: { x: 49, z: -20, r: 13, h: -0.35 },
} as const;

/** Metres from the shore, more than 0 on land. */
export function inland(x: number, z: number): number {
  const a = Math.atan2(z, x);
  const shore = 64 + 8 * Math.sin(2 * a + 1) + 5 * Math.sin(3 * a + 0.5) + 3 * Math.sin(5 * a + 2) + 1.6 * Math.sin(11 * a);
  return shore - Math.hypot(x, z) - 22 * bump(x, z, 60, -26, 17);
}

export class Land {
  readonly heights = new Float32Array((CELLS + 1) ** 2);
  static readonly cells = CELLS;

  /** The hills are the form of an image. */
  constructor(form: Field) {
    for (let j = 0; j <= CELLS; j++)
      for (let i = 0; i <= CELLS; i++) {
        const [x, z] = [(i / CELLS) * 2 - 1, (j / CELLS) * 2 - 1].map((v) => v * HALF) as [number, number];
        this.heights[j * (CELLS + 1) + i] = Land.shape(x, z, form(x / HALF, z / HALF));
      }
  }

  private static shape(x: number, z: number, form: number): number {
    const d = inland(x, z);
    let h = d < 0 ? -9 * smooth(0, 42, -d) - 0.06 * Math.min(-d, 8) : 1.5 * smooth(0, 16, d);
    const hills = smooth(9, 40, d);
    h += hills * (1.5 + 15 * form ** 1.3 + 13 * bump(x, z, SITES.summit.x, SITES.summit.z, 24));
    // steps in the rock, as in the strata it wears
    const step = 2.3;
    const at = h / step;
    const ledge = (Math.floor(at) + smooth(0.32, 0.95, at - Math.floor(at))) * step;
    h = mix(h, ledge, 0.6 * smooth(2.5, 7, h));
    for (const s of Object.values(SITES)) h = mix(s.h, h, smooth(s.r * 0.7, s.r * 1.75, Math.hypot(x - s.x, z - s.z)));
    return h;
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
