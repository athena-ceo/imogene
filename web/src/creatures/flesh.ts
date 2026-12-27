// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The surface of a body at rest, one continuous skin over all its parts, and how each point of it follows the rings.
import type { Body } from './growth';

export type Flesh = { position: Float32Array; index: Uint32Array; rings: Uint16Array; weights: Float32Array };
type Bone = { a: number; b: number; limb: number; from: number[]; way: number[]; long: number; r: number[]; u: number[]; wa: number; wb: number; ha: number; hb: number };

const CELLS = 92; // along the longest side, unless fewer will do from afar
const SMOOTH = 0.55; // how much of a limb's thickness goes into its joint

const middle = (p: Float64Array, ring: number): number[] => [0, 1, 2].map((k) => (p[ring * 12 + k]! + p[ring * 12 + 3 + k]! + p[ring * 12 + 6 + k]! + p[ring * 12 + 9 + k]!) / 4);

function bones({ points, rings }: Body): Bone[] {
  const all: Bone[] = [];
  rings.forEach(({ before, w, h, limb }, b) => {
    if (before < 0) return;
    const [from, to] = [middle(points, before), middle(points, b)];
    const way = to.map((v, i) => v - from[i]!);
    const long = Math.hypot(...way);
    const side = (k: number): number[] => {
      const v = [0, 1, 2].map((i) => points[b * 12 + k * 3 + i]! - points[b * 12 + k * 3 + 6 + i]!);
      const n = Math.hypot(...v);
      return v.map((x) => x / n);
    };
    const [p, q] = [rings[before]!.knob, rings[b]!.knob];
    all.push({ a: before, b, limb, from, way: way.map((v) => v / long), long, r: side(0), u: side(1), wa: rings[before]!.w * p, wb: w * q, ha: rings[before]!.h * p, hb: h * q });
  });
  return all;
}

/** How far a point is from the skin of one length of a part, less than 0 inside; and how far along that length. */
function far(o: Bone, x: number, y: number, z: number, along: { t: number }): number {
  const [px, py, pz] = [x - o.from[0]!, y - o.from[1]!, z - o.from[2]!];
  const f = px * o.way[0]! + py * o.way[1]! + pz * o.way[2]!;
  const t = Math.min(1, Math.max(0, f / o.long));
  along.t = t;
  const w = o.wa + (o.wb - o.wa) * t;
  const h = o.ha + (o.hb - o.ha) * t;
  const e = (f - t * o.long) / Math.min(w, h);
  const r = (px * o.r[0]! + py * o.r[1]! + pz * o.r[2]!) / w;
  const u = (px * o.u[0]! + py * o.u[1]! + pz * o.u[2]!) / h;
  const near = Math.sqrt(r * r + u * u + e * e);
  if (near < 1e-6) return -Math.min(w, h);
  const slope = Math.sqrt((r / w) ** 2 + (u / h) ** 2 + (e / Math.min(w, h)) ** 2);
  return (near * (near - 1)) / slope;
}

export function flesh(body: Body, fine = CELLS): Flesh {
  const all = bones(body);
  const { points, rings } = body;
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  const widest = Math.max(...rings.map((r) => Math.max(r.w, r.h)));
  for (let i = 0; i < points.length; i++) {
    low[i % 3] = Math.min(low[i % 3]!, points[i]!);
    high[i % 3] = Math.max(high[i % 3]!, points[i]!);
  }
  const span = Math.max(...high.map((v, i) => v - low[i]!)) + widest;
  const cell = Math.max(span / fine, 0.014);
  const pad = widest * 0.7 + cell * 3;
  const n = high.map((v, i) => Math.ceil((v - low[i]! + 2 * pad) / cell) + 1) as [number, number, number];
  const start = low.map((v) => v - pad);
  const [nx, ny, nz] = n;
  const FAR = 1e3;
  const whole = new Float32Array(nx * ny * nz).fill(FAR);
  const one = new Float32Array(nx * ny * nz).fill(FAR);
  const along = { t: 0 };

  const limbs = Math.max(...rings.map((r) => r.limb)) + 1;
  for (let limb = 0; limb < limbs; limb++) {
    const mine = all.filter((o) => o.limb === limb);
    const root = Math.min(...mine.slice(0, 2).map((o) => Math.min(o.wa, o.ha)));
    const k = Math.max(limb ? root * SMOOTH * 2 : 0.001, cell);
    const touched: number[] = [];
    for (const o of mine) {
      const reach = Math.max(o.wa, o.wb, o.ha, o.hb) + k + cell * 2;
      const [lo, hi] = [0, 1].map((side) =>
        [0, 1, 2].map((i) => {
          const [p, q] = [o.from[i]!, o.from[i]! + o.way[i]! * o.long];
          const at = side ? Math.max(p, q) + reach : Math.min(p, q) - reach;
          return Math.min(n[i]! - 1, Math.max(0, Math.round((at - start[i]!) / cell)));
        }),
      ) as [number[], number[]];
      for (let z = lo[2]!; z <= hi[2]!; z++)
        for (let y = lo[1]!; y <= hi[1]!; y++)
          for (let x = lo[0]!, i = (z * ny + y) * nx + x; x <= hi[0]!; x++, i++) {
            const d = far(o, start[0]! + x * cell, start[1]! + y * cell, start[2]! + z * cell, along);
            if (one[i] === FAR) touched.push(i);
            if (d < one[i]!) one[i] = d;
          }
    }
    // each limb flows into what it grows from
    for (const i of touched) {
      const [d, e] = [whole[i]!, one[i]!];
      const s = Math.max(k - Math.abs(d - e), 0) / k;
      whole[i] = Math.min(d, e) - (s * s * s * k) / 6;
      one[i] = FAR;
    }
  }

  // one point in each cell the skin goes through, joined to its neighbours
  const position: number[] = [];
  const index: number[] = [];
  const known = new Int32Array(whole.length).fill(-1);
  const step = [1, nx, nx * ny];
  for (let z = 0; z < nz - 1; z++)
    for (let y = 0; y < ny - 1; y++)
      for (let x = 0, i = (z * ny + y) * nx; x < nx - 1; x++, i++) {
        let [sx, sy, sz, cuts] = [0, 0, 0, 0];
        for (let e = 0; e < 12; e++) {
          const axis = e >> 2;
          const [p, q] = [(axis + 1) % 3, (axis + 2) % 3];
          const c = [0, 0, 0];
          c[p] = e & 1;
          c[q] = (e >> 1) & 1;
          const a = i + c[0]! + c[1]! * step[1]! + c[2]! * step[2]!;
          const [d0, d1] = [whole[a]!, whole[a + step[axis]!]!];
          if (d0 < 0 === d1 < 0) continue;
          c[axis] = d0 / (d0 - d1);
          sx += c[0]!;
          sy += c[1]!;
          sz += c[2]!;
          cuts++;
        }
        if (!cuts) continue;
        known[i] = position.length / 3;
        position.push(start[0]! + (x + sx / cuts) * cell, start[1]! + (y + sy / cuts) * cell, start[2]! + (z + sz / cuts) * cell);
      }
  for (let z = 1; z < nz - 1; z++)
    for (let y = 1; y < ny - 1; y++)
      for (let x = 1, i = (z * ny + y) * nx + 1; x < nx - 1; x++, i++)
        for (let axis = 0; axis < 3; axis++) {
          const [d0, d1] = [whole[i]!, whole[i + step[axis]!]!];
          if (d0 < 0 === d1 < 0) continue;
          const [p, q] = [step[(axis + 1) % 3]!, step[(axis + 2) % 3]!];
          const [a, b, c, d] = [known[i]!, known[i - p]!, known[i - p - q]!, known[i - q]!];
          if (a < 0 || b < 0 || c < 0 || d < 0) continue;
          if (d0 < 0) index.push(a, b, c, a, c, d);
          else index.push(a, c, b, a, d, c);
        }

  // each point follows the rings nearest to it, those of a neighbouring limb only where the two are one flesh
  const count = position.length / 3;
  const follow = new Uint16Array(count * 4);
  const weights = new Float32Array(count * 4);
  const near = new Float64Array(all.length);
  const part = new Float64Array(all.length);
  const share = new Float64Array(rings.length);
  for (let v = 0; v < count; v++) {
    let least = Infinity;
    all.forEach((o, i) => {
      near[i] = far(o, position[v * 3]!, position[v * 3 + 1]!, position[v * 3 + 2]!, along);
      part[i] = along.t;
      least = Math.min(least, near[i]!);
    });
    share.fill(0);
    const seen = new Set<number>();
    all.forEach((o, i) => {
      const w = Math.exp(-(near[i]! - least) / (0.16 * Math.min(o.wa, o.ha) + 0.006));
      if (w < 0.01) return;
      const t = part[i]!;
      const s = t * t * (3 - 2 * t);
      share[o.a]! += w * (1 - s);
      share[o.b]! += w * s;
      seen.add(o.a).add(o.b);
    });
    const best = [...seen].sort((a, b) => share[b]! - share[a]!).slice(0, 4);
    const sum = best.reduce((s, r) => s + share[r]!, 0);
    best.forEach((r, i) => {
      follow[v * 4 + i] = r;
      weights[v * 4 + i] = share[r]! / sum;
    });
  }
  return { position: Float32Array.from(position), index: Uint32Array.from(index), rings: follow, weights };
}

/** Where each ring has gone, turned and stretched to, as a matrix for its share of the skin. */
export class Pose {
  private back: Float64Array;
  private now = new Float64Array(12);
  constructor(private body: Body) {
    this.back = new Float64Array(body.rings.length * 12);
    for (let r = 0; r < body.rings.length; r++) {
      this.frame(body.points, r);
      const [a, d, g, b, e, h, c, f, i, x, y, z] = this.now as unknown as number[] as [number, number, number, number, number, number, number, number, number, number, number, number];
      const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
      const inv = [(e * i - f * h) / det, (f * g - d * i) / det, (d * h - e * g) / det, (c * h - b * i) / det, (a * i - c * g) / det, (b * g - a * h) / det, (b * f - c * e) / det, (c * d - a * f) / det, (a * e - b * d) / det];
      this.back.set(inv, r * 12);
      this.back.set([0, 1, 2].map((k) => -(inv[k]! * x + inv[k + 3]! * y + inv[k + 6]! * z)), r * 12 + 9);
    }
  }

  /** Right, up and along as three columns, then the middle. */
  private frame(p: Float64Array, r: number): void {
    const { rings } = this.body;
    const c = r * 12;
    const next = rings[r + 1]?.before === r ? r + 1 : r;
    const last = rings[r]!.before >= 0 ? rings[r]!.before : r;
    for (let k = 0; k < 3; k++) {
      this.now[k] = p[c + k]! - p[c + 6 + k]!;
      this.now[3 + k] = p[c + 3 + k]! - p[c + 9 + k]!;
      let [ahead, behind, mid] = [0, 0, 0];
      for (let i = 0; i < 12; i += 3) {
        ahead += p[next * 12 + i + k]! / 4;
        behind += p[last * 12 + i + k]! / 4;
        mid += p[c + i + k]! / 4;
      }
      this.now[6 + k] = ahead - behind;
      this.now[9 + k] = mid;
    }
  }

  /** Sixteen numbers to a ring, column by column. */
  write(points: Float64Array, out: Float32Array): void {
    const { now, back } = this;
    for (let r = 0; r < this.body.rings.length; r++) {
      this.frame(points, r);
      for (let col = 0; col < 4; col++)
        for (let row = 0; row < 3; row++) {
          const b = r * 12 + col * 3;
          out[r * 16 + col * 4 + row] = now[row]! * back[b]! + now[3 + row]! * back[b + 1]! + now[6 + row]! * back[b + 2]! + (col === 3 ? now[9 + row]! : 0);
        }
      out[r * 16 + 3] = out[r * 16 + 7] = out[r * 16 + 11] = 0;
      out[r * 16 + 15] = 1;
    }
  }
}
