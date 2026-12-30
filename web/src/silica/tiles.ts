// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Any surface, whatever its holes, cut into tiles that know their neighbours.
import { chance } from '../creatures/exact';
import { type Form, type Solid, solid } from './form';
import { type V, add, clamp, cross, dist, dot, from, unit } from './space';

/** `corners` go around it, and `beside` says who is across each edge, or -1. */
export type Tile = { p: V; n: V; size: number; ok: boolean; corners: number[]; beside: number[]; near: number[] };
export type Corner = { p: V; n: V; tiles: [number, number, number] };
export type Tiled = { tiles: Tile[]; corners: Corner[] };

const BOX = 1.42; // half of the room a form may take
const B = 6;
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const;
type Net = { P: Float32Array; tri: Uint32Array; step: number };

/** A fine net of triangles over a form (surface nets), looking only where the surface can be. */
function net({ d, keep }: Solid, res: number): Net {
  const n = res + 1;
  const step = (2 * BOX) / res;
  const at = (i: number): number => i * step - BOX;
  const f = new Float32Array(n * n * n).fill(1);
  for (let bz = 0; bz < n; bz += B)
    for (let by = 0; by < n; by += B)
      for (let bx = 0; bx < n; bx += B) {
        const middle = d(at(bx + B / 2), at(by + B / 2), at(bz + B / 2));
        const near = Math.abs(middle) < step * B * 1.9;
        for (let z = bz; z < Math.min(n, bz + B); z++)
          for (let y = by; y < Math.min(n, by + B); y++)
            for (let x = bx; x < Math.min(n, bx + B); x++) f[x + n * (y + n * z)] = near ? d(at(x), at(y), at(z)) : middle;
      }
  const id = new Int32Array(n * n * n).fill(-1);
  const P: number[] = [];
  const tri: number[] = [];
  const off = [0, 1, n, n + 1, n * n, n * n + 1, n * n + n, n * n + n + 1];
  for (let z = 0; z < res; z++)
    for (let y = 0; y < res; y++)
      for (let x = 0; x < res; x++) {
        const o = x + n * (y + n * z);
        let m = 0;
        for (let k = 0; k < 8; k++) if (f[o + off[k]!]! < 0) m |= 1 << k;
        if (m === 0 || m === 255) continue;
        let [sx, sy, sz, c] = [0, 0, 0, 0];
        for (const [a, b] of EDGES)
          if (((m >> a) & 1) !== ((m >> b) & 1)) {
            const fa = f[o + off[a]!]!;
            const t = fa / (fa - f[o + off[b]!]!);
            sx += (a & 1) + ((b & 1) - (a & 1)) * t;
            sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
            sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
            c++;
          }
        const p: V = [at(x + sx / c), at(y + sy / c), at(z + sz / c)];
        if (!keep(...p)) continue;
        id[o] = P.length / 3;
        P.push(...p);
      }
  const quad = (a: number, b: number, c: number, e: number, flip: boolean): void => {
    if (a < 0 || b < 0 || c < 0 || e < 0) return;
    if (flip) tri.push(a, c, b, b, c, e);
    else tri.push(a, b, c, b, e, c);
  };
  for (let z = 1; z < res; z++)
    for (let y = 1; y < res; y++)
      for (let x = 1; x < res; x++) {
        const o = x + n * (y + n * z);
        const s = f[o]! < 0;
        if (s !== f[o + 1]! < 0) quad(id[o - n - n * n]!, id[o - n * n]!, id[o - n]!, id[o]!, !s);
        if (s !== f[o + n]! < 0) quad(id[o - 1 - n * n]!, id[o - n * n]!, id[o - 1]!, id[o]!, s);
        if (s !== f[o + n * n]! < 0) quad(id[o - 1 - n]!, id[o - n]!, id[o - 1]!, id[o]!, !s);
      }
  return { P: Float32Array.from(P), tri: Uint32Array.from(tri), step };
}

type Links = { start: Uint32Array; to: Uint32Array };
/** Who is beside whom on the net. */
function linked(count: number, tri: Uint32Array): Links {
  const start = new Uint32Array(count + 1);
  for (const v of tri) start[v + 1]! += 2;
  for (let i = 0; i < count; i++) start[i + 1]! += start[i]!;
  const fill = start.slice();
  const to = new Uint32Array(tri.length * 2);
  for (let i = 0; i < tri.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const a = tri[i + k]!;
      to[fill[a]!++] = tri[i + ((k + 1) % 3)]!;
      to[fill[a]!++] = tri[i + ((k + 2) % 3)]!;
    }
  return { start, to };
}

/** Which seed each point of the net belongs to. It spreads along the surface, so never across a gap. */
function claim(P: Float32Array, link: Links, seeds: number[], label: Int32Array): void {
  const far = new Float64Array(label.length).fill(1e9);
  label.fill(-1);
  seeds.forEach((v, s) => ((far[v] = 0), (label[v] = s)));
  for (let now = seeds; now.length; ) {
    const next: number[] = [];
    for (const v of now) {
      const s = seeds[label[v]!]! * 3;
      for (let k = link.start[v]!; k < link.start[v + 1]!; k++) {
        const w = link.to[k]!;
        if (label[w] === label[v]) continue;
        const e = (P[w * 3]! - P[s]!) ** 2 + (P[w * 3 + 1]! - P[s + 1]!) ** 2 + (P[w * 3 + 2]! - P[s + 2]!) ** 2;
        if (e >= far[w]! - 1e-9) continue;
        far[w] = e;
        label[w] = label[v]!;
        next.push(w);
      }
    }
    now = next;
  }
}

/** `count` tiles over a form. `grade` makes them finer towards one end of the axis, `relax` more regular. */
export function tiled(tree: Form, { tiles: count, relax, grade, seed }: { tiles: number; relax: number; grade: number; seed: number }): Tiled {
  const form = solid(tree);
  const c = chance(seed);
  const { P, tri, step } = net(form, Math.round(clamp(2.6 * Math.sqrt(count), 66, 300)));
  if (tri.length < 300) return { tiles: [], corners: [] }; // nothing to grow on
  const points = P.length / 3;
  const link = linked(points, tri);
  const label = new Int32Array(points);
  const weight = Float32Array.from({ length: points }, (_, v) => Math.exp(grade * 2.2 * P[v * 3 + 1]!));
  // the first seeds, more of them where tiles are to be finer
  const run = new Float64Array(points);
  let sum = 0;
  for (let v = 0; v < points; v++) run[v] = sum += Math.sqrt(weight[v]!);
  const n = Math.min(count, points >> 3);
  const picked = new Set<number>();
  while (picked.size < n) {
    const r = c() * sum;
    let [a, b] = [0, points - 1];
    while (a < b) {
      const m = (a + b) >> 1;
      if (run[m]! < r) a = m + 1;
      else b = m;
    }
    picked.add(a);
  }
  let seeds = [...picked];
  const C = new Float32Array(n * 3);
  const W = new Float32Array(n);
  for (let it = 0; it <= relax; it++) {
    claim(P, link, seeds, label);
    C.fill(0);
    W.fill(0);
    for (let v = 0; v < points; v++) {
      const s = label[v]!;
      if (s < 0) continue;
      W[s]! += weight[v]!;
      for (let k = 0; k < 3; k++) C[s * 3 + k]! += P[v * 3 + k]! * weight[v]!;
    }
    if (it === relax) break;
    // each seed goes to the middle of what it has
    const best = new Float32Array(n).fill(1e9);
    const next = seeds.slice();
    for (let v = 0; v < points; v++) {
      const s = label[v]!;
      if (s < 0) continue;
      const w = W[s]!;
      const e = (P[v * 3]! - C[s * 3]! / w) ** 2 + (P[v * 3 + 1]! - C[s * 3 + 1]! / w) ** 2 + (P[v * 3 + 2]! - C[s * 3 + 2]! / w) ** 2;
      if (e < best[s]!) [best[s], next[s]] = [e, v];
    }
    seeds = next;
  }
  for (let s = 0; s < n; s++) for (let k = 0; k < 3; k++) C[s * 3 + k]! /= W[s]!;

  /** The way out of the surface, and how steeply the distance changes there. */
  const slope = ([x, y, z]: V): { n: V; steep: number } => {
    const e = step * 0.5;
    const g: V = [form.d(x + e, y, z) - form.d(x - e, y, z), form.d(x, y + e, z) - form.d(x, y - e, z), form.d(x, y, z + e) - form.d(x, y, z - e)];
    return { n: unit(g), steep: (Math.hypot(...g) || 1) / (2 * e) };
  };
  /** A point brought onto the surface. */
  const land = (p: V): V => {
    let q = p;
    for (let i = 0; i < 2; i++) {
      const g = slope(q);
      q = add(q, g.n, -clamp(form.d(...q) / Math.max(0.3, g.steep), -0.12, 0.12));
    }
    return q;
  };
  const middles = Array.from({ length: n }, (_, s) => land([C[s * 3]!, C[s * 3 + 1]!, C[s * 3 + 2]!]));
  // where three tiles meet is a corner
  const corners: Corner[] = [];
  const known = new Set<string>();
  const of: number[][] = middles.map(() => []);
  for (let i = 0; i < tri.length; i += 3) {
    const t = [label[tri[i]!]!, label[tri[i + 1]!]!, label[tri[i + 2]!]!].sort((a, b) => a - b) as Corner['tiles'];
    if (t[0] < 0 || t[0] === t[1] || t[1] === t[2] || known.has(t.join())) continue;
    known.add(t.join());
    const [a, b, d] = t.map((s) => middles[s]!) as [V, V, V];
    const p = land([(a[0] + b[0] + d[0]) / 3, (a[1] + b[1] + d[1]) / 3, (a[2] + b[2] + d[2]) / 3]);
    for (const s of t) of[s]!.push(corners.length);
    corners.push({ p, n: slope(p).n, tiles: t });
  }
  const tiles = middles.map((p, s): Tile => {
    const up = slope(p).n;
    const u = unit(cross(Math.abs(up[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], up));
    const v = cross(up, u);
    const turn = (k: number): number => {
      const e = from(p, corners[k]!.p);
      return Math.atan2(dot(e, v), dot(e, u));
    };
    const round = of[s]!.map((k) => [turn(k), k] as const).sort((x, y) => x[0] - y[0]).map(([, k]) => k);
    // neighbours share two corners that follow each other
    const beside = round.map((k, i) => {
      const other = corners[round[(i + 1) % round.length]!]!.tiles;
      return corners[k]!.tiles.find((x) => x !== s && other.includes(x)) ?? -1;
    });
    const size = round.length ? round.reduce((m, k) => m + dist(corners[k]!.p, p), 0) / round.length : 0;
    return { p, n: up, size, ok: round.length >= 3, corners: round, beside, near: [...new Set(beside.filter((x) => x >= 0))] };
  });
  const near = tiles.map((t) => t.near);
  tiles.forEach((t, s) => (t.near = t.ok ? t.near.filter((x) => tiles[x]!.ok && near[x]!.includes(s)) : []));
  return { tiles, corners };
}
