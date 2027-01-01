// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A skeleton grows tile by tile from local rules: no rule knows the final shape. After the idea of Pierre Feillet's SILICO
// (2026), and Alan Turing's of 1952; written afresh, on any surface.
import { chance } from '../creatures/exact';
import type { Form } from './form';
import type { Genome } from './genome';
import { type V, add, clamp, cross, dot, from, unit } from './space';
import { type Tiled, tiled } from './tiles';

/** `i`: the tile it stands on, `c`: the corner, `way`: where it leans. */
export type Spine = { i: number; c: number; born: number; strong: number; way: V };
/** `built`: the step at which each tile was, or -1; `signals`: the chemical signal on each. */
export type Skeleton = Tiled & {
  genome: Genome; built: Float32Array; signals: Float32Array; spines: Spine[]; size: number; steps: number; many: number;
  books: { silica0: number; left: number; spent: number; energy0: number; food: number; energy: number; upkeep: number };
};
const COST = { tile: 1, spine: 1.2 };
const LONGEST = 400; // steps

/** The chemical signal: two substances that react and spread (Turing; Gray and Scott). */
class Signal {
  private U: Float32Array;
  private V: Float32Array;
  private U2: Float32Array;
  private V2: Float32Array;
  private start: Uint32Array;
  private to: number[] = [];
  private grain: number;
  private top = 0.05;

  constructor(private g: Genome, private tiles: Tiled['tiles'], private built: Float32Array) {
    const n = tiles.length;
    [this.U, this.V, this.U2, this.V2] = [new Float32Array(n).fill(1), new Float32Array(n), new Float32Array(n), new Float32Array(n)];
    this.start = new Uint32Array(n + 1);
    tiles.forEach((t, i) => {
      this.to.push(...t.near);
      this.start[i + 1] = this.to.length;
    });
    this.grain = g.grain;
  }
  /** It can die out where it has too little room: then it is sown again, finer. */
  begin(usable: number[], c: () => number): void {
    for (let k = 0; k < 4; k++) {
      this.U.fill(1);
      this.V.fill(0);
      for (let s = 0; s < Math.max(3, this.tiles.length / (60 + 40 * k)); s++) {
        const at = usable[Math.floor(c() * usable.length)]!;
        for (const i of [at, ...this.tiles[at]!.near]) this.V[i] = 0.5;
      }
      this.react(3000);
      if (this.V.some((v) => v > 0.2)) break;
      this.grain *= 0.75;
    }
  }
  react(times: number): void {
    const { start, to, built, grain, g } = this;
    const kill = 0.0573 + (g.feed - 0.03) * 0.17 + g.spots * 0.0028; // between the values where it dies out or fills everything
    for (let r = 0; r < times; r++) {
      const { U, V, U2, V2 } = this;
      for (let i = 0; i < built.length; i++) {
        const [a, b] = [start[i]!, start[i + 1]!];
        if (a === b) continue;
        let [u, v] = [0, 0];
        for (let k = a; k < b; k++) {
          u += U[to[k]!]!;
          v += V[to[k]!]!;
        }
        const uvv = U[i]! * V[i]! * V[i]!;
        const feed = g.feed * (built[i]! >= 0 ? 1.03 : 1); // what is built feeds the signal
        U2[i] = U[i]! + grain * (u / (b - a) - U[i]!) - uvv + feed * (1 - U[i]!);
        V2[i] = clamp(V[i]! + grain * 0.5 * (v / (b - a) - V[i]!) + uvv - (feed + kill) * V[i]!);
      }
      [this.U, this.U2, this.V, this.V2] = [U2, U, V2, V];
    }
    this.top = this.V.reduce((m, v) => Math.max(m, v), 0.05);
  }
  raw = (i: number): number => this.V[i]!;
  at = (i: number): number => clamp(this.V[i]! / this.top);
  /** How much stronger it is at one than at another. */
  rises = (i: number, j: number): number => (this.V[j]! - this.V[i]!) / this.top;
}

export function grown(g: Genome): Skeleton {
  const c = chance(g.seed * 7919 + 13);
  const { tiles, corners } = tiled(g.form, g);
  const n = tiles.length;
  const usable = [...tiles.keys()].filter((i) => tiles[i]!.ok);
  const built = new Float32Array(n).fill(-1);
  const signal = new Signal(g, tiles, built);
  if (usable.length) signal.begin(usable, c);
  /** Where, along the surface, each tile would rather be followed. */
  const compass = (i: number): V => {
    const t = tiles[i]!;
    const [x, y, z] = t.p;
    let way = add([0, g.climb, 0], cross(t.n, [0, 1, 0]), g.swirl);
    way = add(way, [Math.sin(3 * y + 5 * z), Math.sin(4 * z + 3 * x + 1), Math.sin(5 * x + 3 * y + 2)], g.wander);
    for (const j of t.near) way = add(way, from(t.p, tiles[j]!.p), signal.rises(i, j) * g.scent * 6);
    return unit(add(way, t.n, -dot(way, t.n)));
  };

  // the books: silica lies near each tile, food is common to all, and every gram must be found again at the end
  const silica = new Float32Array(n).fill(g.silica);
  let [food, energy, spent, upkeep] = [g.food * n, 0.02 * n + 4, 0, 0];
  const energy0 = food + energy;
  const threshold = 0.004 * n + 1;
  const pay = (i: number, cost: number): boolean => {
    if (silica[i]! < cost || energy < cost) return false;
    silica[i]! -= cost;
    energy -= cost;
    spent += cost;
    return true;
  };
  const standing = (i: number): number => tiles[i]!.near.filter((j) => built[j]! >= 0).length;
  const spines: Spine[] = [];
  const spined = new Uint8Array(n);
  /** Whether there is a spine within so many tiles. */
  const crowded = (i: number, reach: number): boolean => {
    let ring = [i];
    const seen = new Set(ring);
    for (let r = 0; r < reach; r++) {
      ring = ring.flatMap((a) => tiles[a]!.near.filter((b) => !seen.has(b) && seen.add(b)));
      if (ring.some((b) => spined[b])) return true;
    }
    return false;
  };
  const brightest = (i: number): number => {
    const bright = (k: number): number => corners[k]!.tiles.reduce((m, t) => m + signal.raw(t), 0);
    return tiles[i]!.corners.reduce((a, k) => (bright(k) > bright(a) ? k : a));
  };

  const foot = usable.reduce((m, i) => Math.min(m, ...tiles[i]!.corners.map((k) => corners[k]!.p[1])), Infinity);
  /** Whether a spine there would lie on the ground, or run into it. */
  const grounded = (k: number): boolean => {
    const { p, n: out } = corners[k]!;
    return p[1] + Math.min(0, out[1] * 1.3 * g.length) < foot + 0.15;
  };

  let step = 0;
  const edge = new Set<number>();
  const put = (i: number): void => {
    built[i] = step;
    edge.delete(i);
    for (const j of tiles[i]!.near) if (built[j]! < 0) edge.add(j);
  };
  // one first tile for each separate piece
  const found = new Uint8Array(n);
  const first = Math.floor(c() * usable.length);
  for (const s of [...usable.slice(first), ...usable.slice(0, first)]) {
    if (found[s]) continue;
    const piece = [s];
    found[s] = 1;
    for (const a of piece)
      for (const b of tiles[a]!.near)
        if (!found[b]) {
          found[b] = 1;
          piece.push(b);
        }
    if (piece.length > n * 0.04 && pay(s, COST.tile)) put(s);
  }

  for (let quiet = 0; quiet <= 6 && step < LONGEST && n; ) {
    step++;
    const eaten = Math.min(food, food * 0.05 + 0.002 * n);
    const lost = Math.min(energy + eaten, 0.0006 * spent);
    food -= eaten;
    energy += eaten - lost;
    upkeep += lost;
    signal.react(10);
    let done = 0;
    if (energy > threshold) {
      // grow from what exists, and pay for it
      const line = [...edge].map((i) => {
        const fits = Math.max(...tiles[i]!.near.filter((j) => built[j]! >= 0).map((j) => dot(unit(from(tiles[j]!.p, tiles[i]!.p)), compass(j))));
        return { i, fits, rank: fits * g.guide + c() * (1 - g.guide) * 2 };
      });
      line.sort((a, b) => b.rank - a.rank);
      for (const { i, fits } of line.slice(0, Math.ceil(2 + line.length * 0.45))) {
        if (energy <= threshold) break;
        if (fits < g.nerve && c() > 0.02) continue; // too far off the way
        if (!pay(i, COST.tile)) continue;
        put(i);
        done++;
      }
      // spines stand where the signal is strong, and apart
      if (g.spines > 0)
        for (const i of usable) {
          const strong = signal.at(i);
          if (built[i]! < 0 || step - built[i]! < 3 || spined[i] || strong < 0.45 || standing(i) < 3 || grounded(brightest(i))) continue;
          if (c() > g.spines * strong ** 3 || crowded(i, Math.round(g.reach)) || !pay(i, COST.spine * Math.min(1, g.silica - 1))) continue;
          spined[i] = 1;
          spines.push({ i, c: brightest(i), born: step, strong: 0.65 + 0.35 * strong, way: [0, 0, 0] });
          done++;
        }
    }
    quiet = done ? 0 : quiet + 1; // it ends by itself
  }
  for (const s of spines) s.way = compass(s.i);
  return {
    genome: g, tiles, corners, built, spines, steps: step,
    signals: Float32Array.from(tiles, (_, i) => signal.at(i)),
    size: Math.sqrt(tiles.reduce((m, t) => m + t.size ** 2, 0) / Math.max(1, n)),
    many: built.reduce((m, b) => m + (b >= 0 ? 1 : 0), 0),
    books: { silica0: g.silica * n, left: silica.reduce((a, b) => a + b, 0), spent, energy0, food, energy, upkeep },
  };
}

const LEAST = 25; // tiles, or it did not take
const SURE: Form = ['open', -0.3, ['egg', 0.9, 0.9]];
/** It grows on its own form or, where that cannot hold it, on a plain one. */
export function surely(look: Genome): ReturnType<typeof grown> {
  const k = grown(look);
  return k.many < LEAST ? grown({ ...look, form: SURE }) : k;
}
