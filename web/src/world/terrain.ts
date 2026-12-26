// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Land grown from an image: what is dark in it lies under the sea, what is light rises. The island then finds where its
// places are, and has paths between them. The same image and the same seed always make the same island. Nothing here draws.
import { type Build, BUILDS, type Nature, type Shape } from './nature';
import { chance, type Field, HALF, Land, level, mix, type Obstacle, type Plan, rise, type Site, smooth, type Spot } from './land';

/** How high an image is, in 256 levels. It is all that is kept of the image an island was made from. */
export type Relief = Uint8Array;
export const FINE = 128; // dots on a side
/** What is remembered of someone's land: where its chance starts, and what it follows if it has the form of an image. */
export type Seedling = { seed: number; relief?: Relief };

const N = 2 * HALF + 1; // the land is thought out metre by metre
const EDGE = 88; // nothing rises from the sea further than this from the middle
const OVER = 92; // metres from the middle to the edges of the image
const TRIES = 16;
const OWN = 5; // tries as it is meant to be; after that gentle hills have a growing share
const ROOM = 20; // metres between two places, at least
const [TROD, VERGE] = [1.3, 4.2]; // metres from the middle of a path to where it is no longer level, and no longer felt
const WET = 0.35;

type Grid = Float32Array;
const grid = (f: (x: number, z: number, k: number) => number): Grid => {
  const g = new Float32Array(N * N);
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) g[k] = f(i - HALF, j - HALF, k);
  return g;
};
const cell = (x: number, z: number): number => Math.min(N - 1, Math.max(0, Math.round(z) + HALF)) * N + Math.min(N - 1, Math.max(0, Math.round(x) + HALF));
const spot = (k: number): Spot => ({ x: (k % N) - HALF, z: Math.floor(k / N) - HALF });
const apart = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z);
const field = (g: Grid): Field => (x, z) => {
  const [u, v] = [x + HALF, z + HALF].map((w) => Math.min(N - 1.0001, Math.max(0, w))) as [number, number];
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const at = (a: number, b: number): number => g[(j + b) * N + i + a]!;
  return mix(mix(at(0, 0), at(1, 0), u - i), mix(at(0, 1), at(1, 1), u - i), v - j);
};

/** Softened over so many metres: three passes of a moving mean are nearly a bell. */
function soft(g: Grid, metres: number): Grid {
  const r = Math.max(1, Math.round(metres));
  let from = g;
  for (let pass = 0; pass < 6; pass++) {
    const to = new Float32Array(N * N);
    const [step, line] = pass % 2 ? [N, 1] : [1, N];
    for (let l = 0; l < N; l++) {
      const at = (i: number): number => from[l * line + Math.min(N - 1, Math.max(0, i)) * step]!;
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += at(i);
      for (let i = 0; i < N; i++) {
        to[l * line + i * step] = sum / (2 * r + 1);
        sum += at(i + r + 1) - at(i - r);
      }
    }
    from = to;
  }
  return from;
}

/** Spread over 0 to 1, but for the few that are far from the rest. */
function spread(g: ArrayLike<number>): Float32Array {
  const sorted = Float32Array.from(g).sort();
  const [low, high] = [sorted[Math.floor(sorted.length * 0.02)]!, sorted[Math.floor(sorted.length * 0.98)]!];
  return Float32Array.from(g, (v) => (high - low < 1e-6 ? 0.5 : Math.min(1, Math.max(0, (v - low) / (high - low)))));
}

/** What is kept of an image. */
export function relief(form: Field): Relief {
  const at = (i: number): number => (2 * (i + 0.5)) / FINE - 1;
  return Uint8Array.from(spread(Array.from({ length: FINE * FINE }, (_, k) => form(at(k % FINE), at(Math.floor(k / FINE))))), (v) => Math.round(v * 255));
}

/** Everything that hangs together, largest first. */
function pieces(of: (k: number) => boolean): number[][] {
  const seen = new Uint8Array(N * N);
  const found: number[][] = [];
  for (let k = 0; k < N * N; k++) {
    if (seen[k] || !of(k)) continue;
    const piece = [k];
    seen[k] = 1;
    for (let n = 0; n < piece.length; n++) {
      const at = piece[n]!;
      for (const next of [at % N ? at - 1 : -1, at % N < N - 1 ? at + 1 : -1, at - N, at + N]) {
        if (next < 0 || next >= N * N || seen[next] || !of(next)) continue;
        seen[next] = 1;
        piece.push(next);
      }
    }
    found.push(piece);
  }
  return found.sort((a, b) => b.length - a.length);
}

/** Metres to the nearest place that is so, everywhere (Felzenszwalb and Huttenlocher, 2012). */
function distance(is: (k: number) => boolean): Grid {
  const d = grid((_x, _z, k) => (is(k) ? 0 : 1e9));
  const [f, v, z] = [new Float64Array(N), new Int32Array(N), new Float64Array(N + 1)];
  for (const [step, line] of [[1, N], [N, 1]] as const)
    for (let l = 0; l < N; l++) {
      for (let i = 0; i < N; i++) f[i] = d[l * line + i * step]!;
      let k = 0;
      [v[0], z[0], z[1]] = [0, -Infinity, Infinity];
      for (let q = 1; q < N; q++) {
        const meet = (): number => (f[q]! + q * q - f[v[k]!]! - v[k]! ** 2) / (2 * (q - v[k]!));
        while (meet() <= z[k]!) k--;
        const s = meet();
        k++;
        [v[k], z[k], z[k + 1]] = [q, s, Infinity];
      }
      k = 0;
      for (let q = 0; q < N; q++) {
        while (z[k + 1]! < q) k++;
        d[l * line + q * step] = (q - v[k]!) ** 2 + f[v[k]!]!;
      }
    }
  return d.map(Math.sqrt);
}

/** The easiest way on foot from what is already reached: longer rather than steep, and dry rather than wet. */
function way(high: Grid, from: readonly Spot[], to: Spot): Spot[] {
  const cost = new Float64Array(N * N).fill(Infinity); // as exact as what it is compared with, or the same way is looked at again and again
  const back = new Int32Array(N * N).fill(-1);
  const heap: [number, number][] = [];
  const push = (c: number, k: number): void => {
    let i = heap.push([c, k]) - 1;
    for (let up; i && heap[(up = (i - 1) >> 1)]![0] > c; i = up) [heap[i], heap[up]] = [heap[up]!, heap[i]!];
  };
  const pop = (): [number, number] => {
    const top = heap[0]!;
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ; ) {
        let least = i;
        for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c]![0] < heap[least]![0]) least = c;
        if (least === i) break;
        [heap[i], heap[least], i] = [heap[least]!, heap[i]!, least];
      }
    }
    return top;
  };
  for (const s of from) push((cost[cell(s.x, s.z)] = 0), cell(s.x, s.z));
  const goal = cell(to.x, to.z);
  while (heap.length) {
    const [c, k] = pop();
    if (k === goal) break;
    if (c > cost[k]!) continue;
    for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      const [i, j] = [(k % N) + dx, Math.floor(k / N) + dz];
      if (i < 0 || j < 0 || i >= N || j >= N) continue;
      const [next, long] = [j * N + i, Math.hypot(dx, dz)];
      const total = c + long * (1 + (Math.abs(high[next]! - high[k]!) / long / 0.3) ** 3 + (high[next]! < WET ? 12 : 0));
      if (total < cost[next]!) {
        cost[next] = total;
        back[next] = k;
        push(total, next);
      }
    }
  }
  const found: Spot[] = [];
  for (let k = goal; k >= 0; k = back[k]!) found.push(spot(k));
  return found.reverse();
}

/** A path without corners, a step every half metre or so. */
function round(path: Spot[]): Spot[] {
  let p = path;
  for (let pass = 0; pass < 3; pass++)
    p = [p[0]!, ...p.slice(1).flatMap((b, i) => [0.25, 0.75].map((t) => ({ x: mix(p[i]!.x, b.x, t), z: mix(p[i]!.z, b.z, t) }))), p.at(-1)!];
  return p;
}

/** Whether a person who lands can reach a place, on foot. */
export function reached(land: Land, places: readonly Spot[], obstacles: readonly Obstacle[] = []): boolean {
  const start = cell(land.plan.sites.landing.x, land.plan.sites.landing.z);
  const seen = new Set([start]);
  for (const queue = [start]; queue.length; ) {
    const k = queue.pop()!;
    const from = spot(k);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const to = { x: from.x + dx, z: from.z + dz };
      const next = cell(to.x, to.z);
      if (seen.has(next)) continue;
      let at = from;
      for (let i = 1; i <= 5 && at; i++) {
        const step = { x: from.x + (dx * i) / 5, z: from.z + (dz * i) / 5 };
        if (!land.open(at, step, obstacles)) break;
        at = step;
      }
      if (Math.hypot(at.x - to.x, at.z - to.z) > 0.01) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return places.every((p) => seen.has(cell(p.x, p.z)));
}

function attempt(form: Grid, build: Build, random: () => number, round_: number): Land | null {
  const between = (a: number, b: number): number => a + (b - a) * random();
  const [lean, long, size_] = [between(0, Math.PI), between(1, 1.25), between(0.88, 1.1)];
  const { slopes, curve, ledge, dry } = build;
  const area = build.area * size_;
  const [high, peak, broadly] = build.high.map((v) => v * between(0.85, 1.15)) as [number, number, number];
  const hill = (x: number, z: number, form_: number, top: Spot): number => high * form_ ** curve + peak * Math.exp(-(apart({ x, z }, top) ** 2) / broadly ** 2);

  // ---- the coast: the sea rises until the island has its size
  const broad = spread(soft(form, 4));
  const held = build.held + 0.2 * round_; // how much the sea is kept to the edges, whatever the image
  const lie = grid((x, z, k) => {
    const [u, v] = [(x * Math.cos(lean) + z * Math.sin(lean)) / long, (z * Math.cos(lean) - x * Math.sin(lean)) * long];
    return Math.hypot(x, z) > EDGE ? -9 : broad[k]! - held * ((u * u + v * v) / 74 ** 2);
  });
  const sea = Float32Array.from(lie).sort()[Math.floor(N * N - area)]!;
  const land = Uint8Array.from(lie, (v) => (v > sea ? 1 : 0));
  const [main, ...islets] = pieces((k) => land[k] === 1);
  if (!main || main.length < area * 0.6) return null;
  for (const p of islets) if (p.length < 50) for (const k of p) land[k] = 0;
  const [open, ...pools] = pieces((k) => !land[k]);
  for (const p of pools) if (p.length < 90) for (const k of p) land[k] = 1;
  const [out, inn] = [distance((k) => land[k] === 1), distance((k) => !land[k])];
  const shore = soft(grid((_x, _z, k) => inn[k]! - out[k]!), 1);
  const home = new Uint8Array(N * N);
  for (const k of main) home[k] = 1;

  // ---- the hills
  const hills = soft(form, 1);
  const best = (of: (s: Spot, k: number) => number): Spot => {
    let [at, most] = [0, -Infinity];
    for (let j = HALF - EDGE; j <= HALF + EDGE; j += 2)
      for (let i = HALF - EDGE; i <= HALF + EDGE; i += 2) {
        const k = j * N + i;
        const v = of(spot(k), k);
        if (v > most) [at, most] = [k, v];
      }
    return spot(at);
  };
  const top = best((_, k) => (home[k] ? broad[k]! + 0.05 * Math.min(shore[k]!, 30) : -Infinity));
  const raw = grid((x, z, k) => rise(shore[k]!, hill(x, z, hills[k]!, top), slopes, ledge));
  const calm = soft(raw, 3);
  const rough = soft(grid((_x, _z, k) => Math.abs(raw[k]! - calm[k]!)), 5);
  const about = (s: Spot, low: number, most: number): number => Math.min(most, Math.max(low, calm[cell(s.x, s.z)]!));

  // ---- its places
  const summit: Site = { ...top, r: 13, h: about(top, 7, 40) };
  const far = (s: Spot, from: Spot, wish: number): number => -Math.max(0, wish - apart(s, from)) * 0.12;
  // one lands on the sunny side, where the sea is open and the way in is not a cliff
  const outside = new Uint8Array(N * N);
  for (const k of open!) outside[k] = 1;
  const seaward = (s: Spot): number => {
    let free = 0;
    for (let a = -2; a <= 2; a++) for (const d of [16, 26, 40]) free += outside[cell(s.x + Math.sin(a * 0.35) * d, s.z + Math.cos(a * 0.35) * d)]!;
    return free / 15;
  };
  const beach = best((s, k) => (home[k] && shore[k]! > 4 && shore[k]! < 9 ? 3 * seaward(s) + (1.5 * s.z) / 80 - Math.abs(s.x) / 90 + far(s, summit, 46) - rough[k]! : -Infinity));
  if (seaward(beach) < 0.6 || apart(beach, summit) < 26) return null;
  const landing: Site = { ...beach, r: 9, h: 1.1 };
  // the gateway is on dry ground, on the way to the summit
  const ahead = 20 / apart(landing, summit);
  const toward = { x: mix(landing.x, summit.x, ahead), z: mix(landing.z, summit.z, ahead) };
  const gate = best((s, k) => (home[k] && shore[k]! > 7 ? -apart(s, toward) - 2 * rough[k]! + far(s, landing, 17) * 4 + far(s, summit, 25) * 4 : -Infinity));
  if (apart(gate, landing) < 14 || apart(gate, landing) > 34) return null;
  const turn = Math.atan2(landing.x - gate.x, landing.z - gate.z);
  const level_ = (away: [Spot, number][]) => (s: Spot, k: number): number => (home[k] && shore[k]! > 12 ? -1.6 * rough[k]! - Math.max(0, calm[k]! - 11) * 0.12 + away.reduce((sum, [p, d]) => sum + far(s, p, d), 0) + Math.min(shore[k]!, 22) * 0.03 : -Infinity);
  const m = best(level_([[summit, 40], [landing, 36], [gate, 24]]));
  const meadow: Site = { ...m, r: 17, h: about(m, 3, 10) };
  const g = best(level_([[summit, 38], [landing, 34], [gate, 24], [meadow, 42]]));
  const grove: Site = { ...g, r: 14, h: about(g, 3, 11) };
  const door: Site = { ...gate, r: 6, h: about(gate, 1.3, 6) };
  // a cove is water with land around it
  const landed = soft(grid((_x, _z, k) => land[k]!), 8);
  const c = best((s, k) => (shore[k]! < -2 && shore[k]! > -7 ? 4 * landed[k]! + far(s, landing, 34) + far(s, gate, 27) * 2 + far(s, meadow, 30) + far(s, grove, 27) + far(s, summit, 32) : -Infinity));
  if (apart(c, gate) < 20) return null;
  const cove: Site = { ...c, r: 11, h: -0.35 };
  const sites = { landing, summit, grove, meadow, cove };
  if (Object.values(sites).some((a, i, all) => all.slice(i + 1).some((b) => apart(a, b) < ROOM))) return null;
  const levels = [landing, door, summit, grove, meadow, cove];

  // ---- its paths
  const levelled = grid((x, z, k) => level(raw[k]!, x, z, levels));
  const smoothed = soft(levelled, 1);
  const paths: Spot[][] = [];
  const steps: (Spot & { h: number })[] = [];
  let from: Spot[] = [landing];
  for (const to of [gate, summit, meadow, grove, cove]) {
    const path = round(way(smoothed, from, to));
    if (path.length < 2) continue;
    // its height goes evenly, whatever the ground does under it
    let h = path.map((s) => Math.max(to === cove ? -0.3 : WET, smoothed[cell(s.x, s.z)]!));
    for (let pass = 0; pass < 60; pass++) h = h.map((v, i) => (i && i < h.length - 1 ? (h[i - 1]! + v + h[i + 1]!) / 3 : v));
    const near = steps.length ? steps.reduce((a, b) => (apart(a, path[0]!) < apart(b, path[0]!) ? a : b)) : null;
    if (near && apart(near, path[0]!) < 2) h = h.map((v, i) => mix(near.h, v, smooth(0, 16, i)));
    path.forEach((s, i) => steps.push({ ...s, h: h[i]! }));
    paths.push(path);
    from = [...from, ...path];
  }
  const [trod, sum] = [new Float32Array(N * N).fill(99), new Float32Array(N * N)];
  const much = new Float32Array(N * N);
  const reach = Math.ceil(VERGE);
  for (const s of steps)
    for (let j = -reach; j <= reach; j++)
      for (let i = -reach; i <= reach; i++) {
        const p = { x: Math.round(s.x) + i, z: Math.round(s.z) + j };
        const [k, d] = [cell(p.x, p.z), apart(p, s)];
        if (d > VERGE) continue;
        const w = Math.exp(-d * d);
        trod[k] = Math.min(trod[k]!, d);
        sum[k]! += w * s.h;
        much[k]! += w;
      }
  const [inshore, lay, near, tread] = [shore, hills, trod, grid((_x, _z, k) => (much[k] ? sum[k]! / much[k]! : 0))].map(field) as [Field, Field, Field, Field];
  const known = field(grid((_x, _z, k) => (much[k] ? 1 : 0)));

  const size = Math.max(...main.map((k) => Math.hypot(spot(k).x, spot(k).z)));
  const plan: Plan = { sites, gate: { ...gate, turn }, facing: turn, wide: Math.min(EDGE, size), coast: [size * 0.35, size + 8], paths, dry };
  const made = Land.of((x, z) => {
    const h = level(rise(inshore(x, z), hill(x, z, lay(x, z), top), slopes, ledge), x, z, levels);
    const share = known(x, z) > 0.99 ? 1 - smooth(TROD, VERGE, near(x, z)) : 0;
    return share ? mix(h, tread(x, z), share) : h;
  }, plan);
  return reached(made, [...Object.values(sites), gate]) ? made : null;
}

/** An island of its own. Where an image makes land that nobody could walk on, the sea is moved until they can. */
export function grown(from: Relief, { seed, build }: Nature): Land {
  const random = chance(seed);
  const at = (i: number, j: number): number => from[Math.min(FINE - 1, Math.max(0, j)) * FINE + Math.min(FINE - 1, Math.max(0, i))]! / 255;
  const form = grid((x, z) => {
    const [u, v] = [x, z].map((w) => ((w / OVER + 1) / 2) * FINE - 0.5) as [number, number];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    return mix(mix(at(i, j), at(i + 1, j), u - i), mix(at(i, j + 1), at(i + 1, j + 1), u - i), v - j);
  });
  const gentle = drawn(seed, 'hills');
  for (let n = 0; n < TRIES; n++) {
    const share = Math.max(0, (n - OWN) / (TRIES - OWN));
    const land = attempt(share ? grid((x, z, k) => mix(form[k]!, gentle(x / OVER, z / OVER), share)) : form, share > 0.5 ? BUILDS.hills : build, random, Math.min(n, OWN));
    if (land) return land;
  }
  throw new Error(`no island grows from seed ${seed}`);
}

/** Land that chance draws, of one shape. Its middle is at 0, 0 and its edges at -1 and 1. */
export function drawn(seed: number, shape: Shape): Field {
  const random = chance(seed ^ 0x5eed);
  const between = (a: number, b: number): number => a + (b - a) * random();
  const table = Float32Array.from({ length: 4096 }, () => random());
  const noise = (x: number, y: number): number => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [smooth(0, 1, x - i), smooth(0, 1, y - j)];
    const at = (a: number, b: number): number => table[((i + a) & 63) + ((j + b) & 63) * 64]!;
    return mix(mix(at(0, 0), at(1, 0), u), mix(at(0, 1), at(1, 1), u), v);
  };
  /** Noise bent by other noise, with crests or without. */
  const wander = (wide: number, crest: number, bend = 1.2): Field => (x, y) => {
    const [p, q] = [(x + 9) * wide, (y + 9) * wide];
    const [a, b] = [p + bend * (noise(p + 31, q) - 0.5), q + bend * (noise(p, q + 47) - 0.5)];
    let [sum, much] = [0, 0];
    for (let o = 0, size = 1; o < 4; o++, size *= 0.5) {
      const n = noise(a / size + 13 * o, b / size + 7 * o);
      sum += size * mix(n, 1 - Math.abs(2 * n - 1), crest);
      much += size;
    }
    return sum / much;
  };
  const turn = between(0, Math.PI * 2);
  const turned = (x: number, y: number): [number, number] => [x * Math.cos(turn) + y * Math.sin(turn), y * Math.cos(turn) - x * Math.sin(turn)];
  const soft_ = wander(between(1.3, 2), 0);
  const bell = (d: number, wide: number): number => Math.exp(-((d / wide) ** 2));
  /** As far from the middle as chance wants, but never quite round. */
  const about = (x: number, y: number, much: number): number => Math.hypot(x, y) * (1 + much * (soft_(x + 3, y) - 0.5));
  switch (shape) {
    case 'hills': return wander(between(1.5, 2.6), random() * 0.7, 0.5 + 1.6 * random());
    case 'dunes': {
      const [waves, form] = [between(7, 11), wander(1.2, 0)];
      return (x, y) => {
        const [u, v] = turned(x, y);
        const w = (u * waves) / 2 + 1.6 * soft_(u, v) + 0.5 * Math.sin(v * 3);
        const at = w - Math.floor(w); // a long side to the wind, and a short one away from it
        return 0.35 * form(x, y) + 0.65 * (at < 0.72 ? smooth(0, 0.72, at) : 1 - smooth(0.72, 1, at));
      };
    }
    case 'atoll': {
      const [far, gap] = [between(0.56, 0.64), between(0.22, 0.4)];
      return (x, y) => {
        const [u, v] = turned(x, y);
        const pass = bell(Math.hypot(u - far, v), gap); // the way in, where the ring is broken
        return Math.max(0, bell(about(x, y, 0.35) - far, 0.17) * (0.75 + 0.5 * soft_(x * 2, y * 2)) - 0.9 * pass);
      };
    }
    case 'crescent': {
      const [cx, form] = [between(0.26, 0.38), wander(2.4, 0.6)];
      return (x, y) => {
        const [u, v] = turned(x, y);
        return Math.max(0, bell(about(x, y, 0.3), 0.72) - 1.25 * bell(Math.hypot(u - cx - 0.1, v), 0.4)) * (0.7 + 0.6 * form(x, y));
      };
    }
    case 'volcano': {
      const [mouth, form] = [between(0.13, 0.19), wander(3.2, 0.9)];
      return (x, y) => {
        const d = about(x, y, 0.3);
        const cone = Math.max(0, 1 - d / 0.95) ** 1.35 * (0.86 + 0.28 * form(x, y));
        return cone - 0.62 * smooth(mouth * 1.35, mouth * 0.4, d);
      };
    }
    case 'spine': {
      const [bend, form] = [between(0.35, 0.6), wander(3, 0.8)];
      return (x, y) => {
        const [u, v] = turned(x, y);
        const off = Math.abs(v - bend * 0.5 * Math.sin(u * 3.4));
        return bell(off, 0.27) * bell(u, 0.85) * (0.55 + 0.35 * Math.cos(u * 11) ** 2 + 0.3 * form(x, y));
      };
    }
    case 'canyons': {
      const [form, cut] = [wander(1.3, 0), wander(between(1.7, 2.4), 1, 1.8)];
      return (x, y) => (0.62 + 0.5 * form(x, y)) * (1 - 0.95 * smooth(0.66, 0.8, cut(x, y)));
    }
    case 'towers': {
      const rocks = Array.from({ length: 26 }, () => ({ a: random() * Math.PI * 2, d: Math.sqrt(random()) * 0.78, r: between(0.07, 0.15), h: between(0.45, 1) }));
      return (x, y) => {
        let high = 0;
        for (const { a, d, r, h } of rocks) high = Math.max(high, h * smooth(r * 1.25, r * 0.7, Math.hypot(x - Math.cos(a) * d, y - Math.sin(a) * d) * (0.85 + 0.3 * soft_(x * 5, y * 5))));
        return Math.max(high, 0.16 * soft_(x, y) + 0.12 * bell(Math.hypot(x, y), 0.7));
      };
    }
    case 'terraces': {
      const [cx, cy] = [between(-0.3, 0.3), between(-0.3, 0.3)];
      return (x, y) => 0.75 * Math.max(0, 1 - about(x - cx, y - cy, 1.1) / 1.05) + 0.3 * soft_(x * 1.4, y * 1.4);
    }
  }
}

/** An island of its own, made by chance alone or from an image. */
export const homeland = (own: Nature, image?: Relief): Land => grown(image ?? relief(drawn(own.seed, own.shape)), own);
