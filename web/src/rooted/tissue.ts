// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What everything that stays in one place is made of: tubes along a path, round or flat. Each point knows what it grows out of,
// when, and what holds it, so that one piece of code makes them all grow and all give way to the water.
import { add, clamp, cross, dot, from as to, unit, type V } from '../silica/space';

/** A point is held twice. Its stem stands at `foot` and gives way by `up`. What grows from the stem, such as a leaf or an arm, is
 * hinged at `base` and gives way by `along`. Both are 0 where nothing moves. */
export type Hold = { foot: V; up: number; base: V; along: number };
export const still = (foot: V): Hold => ({ foot, up: 0, base: foot, along: 0 });
type Of<T> = (t: number, turn: number) => T;
export type Tube = {
  radius: Of<number>; sides: number; born: (t: number) => number; hold: (t: number) => Hold; hue: Of<number>;
  /** Thickness over width, and which way the width lies. */
  flat?: number; side?: V;
  /** How far its edges fold, in widths, and how many times. */
  ruffle?: number; folds?: number; mark?: Of<number>;
  /** The point of the path at which it goes back inside itself. */
  lip?: number;
};
/** What each point says, and in how many numbers. */
export const SIZES = { position: 3, source: 3, foot: 3, base: 3, give: 2, look: 3 } as const;
type Name = keyof typeof SIZES;
/** A body as numbers, to be drawn elsewhere than where it grew. */
export type Flesh = { parts: Record<Name, Float32Array<ArrayBuffer>>; index: Uint32Array<ArrayBuffer> };

export class Tissue {
  private data = Object.fromEntries(Object.keys(SIZES).map((k) => [k, [] as number[]])) as Record<Name, number[]>;
  private index: number[] = [];

  get points(): number {
    return this.data.position.length / 3;
  }

  /** `look`: how far from the foot, 0, to what grew last, 1; the chemical signal; when it is born. */
  point(p: V, source: V, hold: Hold, hue: number, mark: number, born: number): void {
    const { data } = this;
    data.position.push(...p);
    data.source.push(...source);
    data.foot.push(...hold.foot);
    data.base.push(...hold.base);
    data.give.push(hold.up, hold.along);
    data.look.push(hue, mark, born);
  }

  triangle(a: number, b: number, c: number): void {
    this.index.push(a, b, c);
  }

  tube(path: readonly V[], o: Tube): void {
    const { sides, flat = 1, ruffle = 0, folds = 0, lip = Infinity } = o;
    const first = this.points;
    const last = path.length - 1;
    let way = unit(to(path[0]!, path[1]!));
    let side = unit(square(o.side ?? (Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]), way));
    path.forEach((p, j) => {
      const t = j / last;
      const [before, after] = [path[Math.max(0, j - 1)]!, path[j === lip ? j : Math.min(last, j + 1)]!];
      way = j > lip ? unit(to(after, before)) : unit(to(before, after));
      side = unit(square(side, way));
      const over = cross(way, side);
      const [hold, born] = [o.hold(t), o.born(t)];
      for (let k = 0; k < sides; k++) {
        const turn = k / sides;
        const a = turn * 2 * Math.PI;
        const r = o.radius(t, turn);
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const fold = ruffle * r * c * c * Math.sin(t * folds * 2 * Math.PI + (c > 0 ? 0 : 2.1));
        this.point(add(add(p, side, c * r), over, s * r * flat + fold), p, hold, o.hue(t, turn), o.mark?.(t, turn) ?? 0, born);
        if (j === last) continue;
        const [x, y] = [first + j * sides + k, first + j * sides + ((k + 1) % sides)];
        this.index.push(x, y, x + sides, y, y + sides, x + sides);
      }
    });
  }

  flesh(): Flesh {
    const parts = Object.fromEntries(Object.entries(this.data).map(([name, all]) => [name, new Float32Array(all)])) as Flesh['parts'];
    return { parts, index: new Uint32Array(this.index) };
  }
}
const square = (a: V, way: V): V => add(a, way, -dot(a, way));

/** A curve through some points, in even steps. */
export function smoothly(points: readonly V[], steps: number): V[] {
  const last = points.length - 1;
  const at = (i: number): V => points[clamp(i, 0, last)]!;
  return Array.from({ length: steps + 1 }, (_, n) => {
    const x = (n / steps) * last;
    const i = Math.min(last - 1, Math.floor(x));
    const t = x - i;
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    return [0, 1, 2].map((k) => 0.5 * (2 * b[k]! + (c[k]! - a[k]!) * t + (2 * a[k]! - 5 * b[k]! + 4 * c[k]! - d[k]!) * t * t + (3 * b[k]! - a[k]! - 3 * c[k]! + d[k]!) * t ** 3)) as V;
  });
}
/** From 1 to 0 over the last part of something, as the end of a finger does. */
export const tip = (t: number, over: number): number => Math.sqrt(Math.max(0, 1 - clamp((t - 1 + over) / over) ** 2));
