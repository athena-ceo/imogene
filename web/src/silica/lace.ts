// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A grown skeleton as one surface of triangles: every tile a ring of rounded silica around its hole, joined without a seam
// to its neighbours. Each point knows when it is born, and what it grows out of.
import type { Skeleton, Spine } from './grow';
import { type V, add, between, clamp, cross, dist, dot, from, unit } from './space';

/** `kind` is, for each point, 1 on a spine and 0 on a tile, then the chemical signal there. */
export type Lace = { position: Float32Array; normal: Float32Array; from: Float32Array; born: Float32Array; kind: Float32Array; index: Uint32Array };
type Stop = [p: V, thick: number, born: number];

/** The points and triangles as they come. */
class Net {
  private position: number[] = [];
  private normal: number[] = [];
  private root: number[] = [];
  private born: number[] = [];
  private kind: number[] = [];
  private index: number[] = [];
  get at(): number {
    return this.born.length;
  }
  point(p: V, n: V, root: V, born: number, spine: number, signal: number): void {
    this.position.push(...p);
    this.normal.push(...n);
    this.root.push(...root);
    this.born.push(born);
    this.kind.push(spine, signal);
  }
  /** Joins rows of `m` points, each named by its first. */
  strip(rows: number[], m: number, closed: boolean): void {
    for (let r = 0; r + 1 < rows.length; r++)
      for (let k = 0; k < (closed ? m : m - 1); k++) {
        const [a, b] = [rows[r]! + k, rows[r]! + ((k + 1) % m)];
        const [c, d] = [rows[r + 1]! + k, rows[r + 1]! + ((k + 1) % m)];
        this.index.push(a, b, c, b, d, c);
      }
  }
  done(): Lace {
    const [position, normal, root, born, kind] = [this.position, this.normal, this.root, this.born, this.kind].map((v) => Float32Array.from(v)) as [Float32Array, Float32Array, Float32Array, Float32Array, Float32Array];
    return { position, normal, from: root, born, kind, index: Uint32Array.from(this.index) };
  }
}

/** `rings` across each strut and `sides` around each tile: fewer for what is seen from afar. */
export function laced(s: Skeleton, { rings, sides }: { rings: number; sides: number }): Lace {
  const { genome: g, tiles, corners, built, signals, size } = s;
  const net = new Net();
  const has = (i: number): boolean => i >= 0 && built[i]! >= 0;
  const arc = Array.from({ length: rings }, (_, k) => {
    const a = Math.PI / 2 - (k / (rings - 1)) * Math.PI;
    return [Math.cos(a), Math.sin(a)] as const;
  });
  const mean = (of: number[], f: (t: number) => number): number => of.reduce((m, t) => m + f(t), 0) / of.length;
  const signalAt = corners.map((c) => mean(c.tiles, (t) => signals[t]!));
  const sizeAt = corners.map((c) => mean(c.tiles, (t) => tiles[t]!.size));
  // the relief: what the chemical signal raises
  const raised = (p: V, n: V, signal: number): V => add(p, n, g.relief * size * 2.4 * (signal - 0.3));
  const joints = corners.map((c, k) => raised(c.p, c.n, signalAt[k]!));
  const middles = tiles.map((t, i) => raised(t.p, t.n, signals[i]!));

  /** At a corner that is not closed all around, the way out of what is built. */
  const outwards = new Map<number, V>();
  const out = (c: number): V => {
    let way = outwards.get(c);
    if (!way) {
      const own = corners[c]!.tiles.filter(has).map((i) => middles[i]!);
      const e = from(own.reduce((a, b) => add(a, b, 1 / own.length), [0, 0, 0]), joints[c]!);
      way = unit(add(e, corners[c]!.n, -dot(e, corners[c]!.n)));
      outwards.set(c, way);
    }
    return way;
  };

  tiles.forEach((t, i) => {
    if (!has(i)) return;
    const m = t.corners.length;
    const c = middles[i]!;
    const each = Math.max(1, Math.ceil(sides / m)); // points along one edge
    const rim = t.corners.flatMap((a, k) => {
      const b = t.corners[(k + 1) % m]!;
      return Array.from({ length: each }, (_, j) => {
        const f = j / each;
        const p = between(joints[a]!, joints[b]!, f);
        // struts are thinner at their middle than where they meet
        const thick = (sizeAt[a]! + (sizeAt[b]! - sizeAt[a]!) * f) * g.thick * (1 - 0.18 * 4 * f * (1 - f));
        return { p, n: unit(between(corners[a]!.n, corners[b]!.n, f)), thick, signal: signalAt[a]! + (signalAt[b]! - signalAt[a]!) * f, r: dist(p, c) };
      });
    });
    const least = Math.min(...rim.map(({ r }) => r));
    const open = clamp(g.hole * (1 - g.uneven * (signals[i]! - 0.35) * 1.5), 0.08, 0.9);
    // it grows out of the neighbour that came before
    let [root, first] = [c, built[i]!];
    t.beside.forEach((o, k) => {
      if (!has(o) || built[o]! >= first) return;
      first = built[o]!;
      root = between(joints[t.corners[k]!]!, joints[t.corners[(k + 1) % m]!]!, 0.5);
    });
    const rows = arc.map(([x, y]) => {
      const row = net.at;
      for (const { p, n, thick, signal, r } of rim) {
        const hole = between(c, p, (((1 - g.round) * r + g.round * least) * open) / r);
        const wide = dist(p, hole) || 1e-6;
        const d = unit(from(p, hole));
        net.point(add(add(p, d, wide * x), n, thick * y), unit(add([d[0] * x * thick, d[1] * x * thick, d[2] * x * thick], n, y * wide)), root, built[i]!, 0, signal + (signals[i]! - signal) * x);
      }
      return row;
    });
    net.strip(rows, rim.length, true);
    // an edge without a neighbour is rounded off
    t.beside.forEach((o, k) => {
      if (has(o)) return;
      const [a, b] = [out(t.corners[k]!), out(t.corners[(k + 1) % m]!)];
      const half = arc.map(([x, y]) => {
        const row = net.at;
        for (let j = 0; j <= each; j++) {
          const { p, n, thick, signal } = rim[(k * each + j) % rim.length]!;
          const d = unit(between(a, b, j / each));
          net.point(add(add(p, d, thick * x), n, thick * y), unit(add([d[0] * x, d[1] * x, d[2] * x], n, y)), root, built[i]!, 0, signal);
        }
        return row;
      });
      net.strip(half.reverse(), each + 1, false);
    });
  });

  /** A stem along points, round or with blades. */
  const stem = (path: Stop[], signal: number, blades: number): void => {
    const m = blades ? blades * 6 : 7;
    let u: V | null = null;
    const rows = path.map(([p, r, born], k) => {
      const before = path[Math.max(0, k - 1)]![0];
      const d = unit(from(before, path[Math.min(path.length - 1, k + 1)]![0]));
      u = unit(cross(u ? cross(d, u) : Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], d));
      const v = cross(d, u);
      const row = net.at;
      for (let j = 0; j < m; j++) {
        const q = (j / m) * Math.PI * 2;
        const n = add([u[0] * Math.cos(q), u[1] * Math.cos(q), u[2] * Math.cos(q)], v, Math.sin(q));
        net.point(add(p, n, r * (blades ? 0.5 + 0.8 * (0.5 + 0.5 * Math.cos(q * blades)) ** 2 : 1)), n, before, born, 1, signal);
      }
      return row;
    });
    net.strip(rows, m, true);
  };
  const JOINTS = 9;
  const strut = size * g.thick;
  const spine = ({ c, strong, way, born }: Spine): void => {
    const long = g.length * strong;
    const wide = Math.min(strut * g.stout, long * 0.16);
    let d = corners[c]!.n;
    let p = add(joints[c]!, d, -strut * 0.6);
    const path: Stop[] = [];
    for (let k = 0; k <= JOINTS; k++) {
      const t = k / JOINTS;
      path.push([p, wide * ((1 - t) ** 0.8 * (1 + 1.4 * Math.max(0, 1 - t * 6)) + 0.03), born + t * 7]);
      d = unit(add(d, way, g.curl * 0.24));
      p = add(p, d, long / JOINTS);
    }
    stem(path, 0.2 + 0.8 * strong, g.blades > 2.5 ? Math.round(g.blades) : 0);
  };
  s.spines.forEach(spine);
  return net.done();
}
