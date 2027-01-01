// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// From genes to a body, for each way to grow.
import { type Chance, chance } from '../creatures/exact';
import { surely } from '../silica/grow';
import { laced } from '../silica/lace';
import { add, between, clamp, dist, dot, from as to, unit, type V } from '../silica/space';
import type { Genes, Habit, Rooted } from './genome';
import { read, signal } from './signal';
import { type Flesh, type Hold, smoothly, still, tip, Tissue } from './tissue';

const TURN = Math.PI * 2;
const GOLDEN = TURN * 0.381966; // the turn between one leaf and the next that hides the fewest
const round = (a: number, r: number, y = 0): V => [Math.cos(a) * r, y, Math.sin(a) * r];
const FOOT: V = [0, 0, 0];
const SUNK = -0.08; // metres that go into the sand

/** Points in free water call the nearest tip, and are used up by the first that comes near (Runions and others, 2007). */
function branch(g: Genes<'branch'>, c: Chance, tissue: Tissue): void {
  const size = Math.max(g.tall, g.wide);
  const [near, step] = [g.apart * size, g.apart * size * 0.5];
  type Node = { p: V; parent: number; way: V; children: number[]; r: number; far: number; end: number };
  const nodes: Node[] = [{ p: [0, SUNK, 0], parent: -1, way: [0, 1, 0], children: [], r: 0, far: 0, end: 0 }];
  let calls = Array.from({ length: g.many }, () => {
    const [r, a] = [Math.sqrt(c()), c() * TURN];
    const [top, low] = [g.tall * (1 - g.round * r * r * 0.8), g.tall * g.low * (0.25 + 0.75 * r)];
    const x = Math.cos(a) * r * g.wide;
    return { p: [x, low + (top - low) * c(), Math.sin(a) * r * g.wide * g.flat + (1 - g.flat) * 0.25 * x * x] as V, best: 0, d: Infinity };
  });
  let seen = 0;
  for (let round = 0; round < 300 && calls.length && nodes.length < 4200; round++) {
    for (const q of calls)
      for (let i = seen; i < nodes.length; i++) {
        const d = dist(q.p, nodes[i]!.p);
        if (d < q.d) [q.best, q.d] = [i, d];
      }
    seen = nodes.length;
    calls = calls.filter((q) => q.d > near);
    const pulls = new Map<number, V>();
    for (const q of calls) pulls.set(q.best, add(pulls.get(q.best) ?? [0, 0, 0], unit(to(nodes[q.best]!.p, q.p))));
    const spent = new Set<number>();
    for (const [i, pull] of pulls) {
      const n = nodes[i]!;
      const way = unit(add(add(add(unit(pull), n.way, 0.55), [0, 1, 0], g.rise * 0.6), [c() - 0.5, c() - 0.5, c() - 0.5], g.wander * 2));
      if (n.children.length > 2 || n.children.some((k) => dot(nodes[k]!.way, way) > 0.93)) {
        spent.add(i);
        continue;
      }
      n.children.push(nodes.length);
      nodes.push({ p: add(n.p, way, step), parent: i, way, children: [], r: 0, far: n.far + step, end: 0 });
    }
    if (spent.size) calls = calls.filter((q) => !spent.has(q.best));
  }
  // a branch is as thick as what it feeds
  const thin = g.thin * Math.min(1, size);
  for (let i = nodes.length - 1; i >= 0; i--) {
    const n = nodes[i]!;
    n.r = n.children.length ? n.children.reduce((s, k) => s + nodes[k]!.r ** g.pipe, 0) ** (1 / g.pipe) + thin * 0.006 : thin;
    n.end = n.children.length ? Math.max(...n.children.map((k) => nodes[k]!.end)) + step : 0;
  }
  for (let s = 0; s < 2; s++) for (const n of nodes) if (n.parent >= 0 && n.children.length) n.p = between(n.p, between(nodes[n.parent]!.p, nodes[n.children[0]!]!.p, 0.5), 0.4);
  const longest = Math.max(...nodes.map((n) => n.far));
  const starts: [number, number][] = [[0, nodes[0]!.children[0]!]];
  while (starts.length) {
    const [a, b] = starts.pop()!;
    const line = [a];
    for (let i: number | undefined = b; i !== undefined; ) {
      line.push(i);
      const [next, ...others] = [...nodes[i]!.children].sort((x, y) => nodes[y]!.r - nodes[x]!.r);
      for (const o of others) starts.push([i, o]);
      i = next;
    }
    const some = line.map((i) => nodes[i]!);
    const at = (t: number, f: (n: Node) => number): number => {
      const x = t * (some.length - 1);
      const i = Math.min(some.length - 2, Math.floor(x));
      return f(some[i]!) + (f(some[i + 1]!) - f(some[i]!)) * (x - i);
    };
    const own = some[1]!.r;
    const ends = Math.min(0.9, 1.4 / some.length + 0.06);
    const path = smoothly(some.map((n) => n.p), Math.max(5, Math.round(some.length * (own > 0.02 ? 1.7 : 1.1))));
    tissue.tube(path, {
      sides: clamp(Math.round(4 + own * 100), 5, 14),
      radius: (t) => Math.min(own * 1.25, at(t, (n) => n.r)) * (1 + g.knob * clamp((t - 1 + ends * 1.6) / ends)) * tip(t, ends * 0.7),
      born: (t) => at(t, (n) => n.far) / longest,
      hue: (t) => 0.5 * clamp(at(t, (n) => n.p[1]) / g.tall) + 0.5 * (1 - clamp(at(t, (n) => n.end) / (size * 0.16))),
      hold: (t) => ({ ...still(FOOT), up: g.soft * clamp(at(t, (n) => n.p[1]) / g.tall) }),
    });
  }
}

const LEAF = 22; // steps along a leaf
function frond(g: Genes<'frond'>, c: Chance, tissue: Tissue): void {
  for (let s = 0; s < g.stems; s++) {
    const out = s ? g.spread * Math.sqrt((s + 0.5) / g.stems) : 0;
    const a = s * GOLDEN + c() * 0.4;
    const foot = round(a, out);
    const tall = g.tall * (0.5 + 0.55 * c()) * (1 - 0.3 * (out / Math.max(g.spread, 0.01)) ** 2);
    const over = round(a + (c() - 0.5) * 2, g.lean * tall);
    const sway = round(c() * TURN, tall * 0.07);
    const path = smoothly([add(foot, [0, SUNK, 0]), add(add(foot, [0, tall * 0.3, 0]), sway), add(add(foot, [0, tall * 0.68, 0], 1), add(between(FOOT, over, 0.4), sway, -1)), add(add(foot, over), [0, tall * (1 - g.lean * 0.4), 0])], g.leaves ? 30 : 14);
    const start = 0.25 * c();
    const broad = Math.max(g.broad, g.thin);
    const held = (t: number): Hold => ({ foot, up: g.soft * t, base: foot, along: 0 });
    tissue.tube(path, {
      sides: 6, flat: g.broad > g.thin ? 0.14 : 1, side: round(c() * TURN, 1), ruffle: g.broad > g.thin ? g.ruffle * 0.5 : 0, folds: 3,
      radius: (t) => (g.broad > g.thin ? broad * (0.55 + 0.6 * Math.sin(Math.PI * (0.15 + 0.7 * t))) * tip(t, 0.35) : g.thin * (1 - 0.55 * t) * (1 + 1.2 * Math.exp(-t * 26)) * tip(t, 0.02)),
      born: (t) => start + t * 0.6, hold: held, hue: (t) => 0.15 + 0.75 * t,
    });
    for (let k = 0; k < g.leaves; k++) {
      const t = g.first + (1 - g.first) * ((k + 0.5) / g.leaves);
      const x = t * (path.length - 1);
      const base = between(path[Math.floor(x)]!, path[Math.min(path.length - 1, Math.floor(x) + 1)]!, x % 1);
      const turn = k * g.turn + s;
      const long = g.long * (1 - 0.45 * t) * (0.75 + 0.5 * c());
      const stalk = g.float * 1.5 + 0.02;
      const born = start + 0.6 * t;
      const hold = (u: number): Hold => ({ foot, up: g.soft * t, base, along: 0.25 * (long > 0.05 ? 1 : 0.3) + 0.75 * u });
      const reach = long + stalk + g.float * 2;
      const way = round(turn, 1);
      const line = smoothly([base, add(add(base, way, reach * 0.34), [0, reach * 0.16, 0]), add(add(base, way, reach * 0.7), [0, reach * (0.18 - g.droop * 0.3), 0]), add(add(base, way, reach * 0.95), [0, reach * (0.14 - g.droop * 0.75), 0])], long > 0.05 ? LEAF : 8);
      const neck = (stalk + g.float * 2) / reach; // the part before the blade
      if (g.float > 0.012) {
        const ball = long > 0.05 ? [base, line[Math.max(1, Math.round(neck * LEAF))]!] : [base, line[8]!];
        tissue.tube(smoothly(ball as V[], 9), {
          sides: 7, radius: (u) => Math.max(g.thin * 0.35, g.float * Math.sqrt(Math.max(0, 1 - ((u - 0.62) / 0.38) ** 2))) * tip(u, 0.02), born: () => born + 0.1, hold: (u) => hold(u * neck), hue: () => 0.9,
        });
      }
      if (long > 0.05) {
        tissue.tube(line, {
          sides: 8, flat: 0.1, side: [-way[2], 0.25, way[0]], ruffle: g.ruffle, folds: 1 + long * 2.2,
          radius: (u) => Math.max(g.thin * 0.3, g.wide * clamp((u - neck * 0.9) / 0.2) ** 0.7 * (1 - 0.35 * u)) * tip(u, 0.5),
          born: (u) => born + 0.2 * u, hold, hue: (u) => 0.35 + 0.35 * t + 0.25 * u,
        });
      }
    }
  }
}

function crown(g: Genes<'crown'>, c: Chance, tissue: Tissue): void {
  const { tall, wide } = g;
  const bend = round(c() * TURN, tall * 0.16);
  const spine = smoothly([[0, SUNK, 0], add([0, tall * 0.5, 0], bend), add([0, tall, 0], bend, 0.7)], 20);
  const top = spine[20]!;
  const body = (up: number): Hold => ({ ...still(FOOT), up: 0.35 * g.soft * up });
  const squat = clamp(1 - tall / (wide * 5));
  tissue.tube(spine, {
    sides: 28, radius: (t, a) => wide * (1 + 0.25 * squat * Math.exp(-t * 9) + 0.12 * Math.sin(Math.PI * t) * squat) * (1 + 0.03 * Math.cos(a * TURN * 9)), born: (t) => t * 0.35, hold: body, hue: (t) => 0.3 * t, mark: (t) => 0.5 + 0.5 * Math.sin(t * tall * 50),
  });
  // the disc that closes it, and the mouth in its middle
  const disc = smoothly([top, add(top, [0, wide * 0.16, 0]), add(top, [0, wide * 0.05, 0])], 8);
  tissue.tube(disc, { sides: 28, radius: (t) => wide * (1 - t) ** 0.6, born: () => 0.35, hold: () => body(1), hue: (t) => 0.3 - 0.3 * t, mark: (t) => Number(t > 0.7) });
  for (let k = 0; k < g.arms; k++) {
    const inner = Math.sqrt((k + 0.5) / g.arms);
    const out = 1 - g.rows * (1 - inner);
    const a = g.rows < 0.12 ? (k / g.arms) * TURN : k * GOLDEN;
    const base = add(add(top, round(a, 1), wide * out * 0.97), [0, wide * 0.1 * (1 - out), 0]);
    const long = g.long * (0.8 + 0.35 * c()) * (0.65 + 0.35 * out);
    const lean = clamp(out * (1.15 - g.cup), 0.05, 1.3);
    const way = unit(add(round(a, Math.sin(lean * 1.5)), [0, Math.cos(lean * 1.5), 0]));
    const side: V = [-way[2], 0, way[0]];
    const wind = (c() - 0.5) * 0.5;
    const steps = g.feather ? 14 : 11;
    const line: V[] = [base];
    for (let u = 0; u < steps; u++) {
      const turned = unit(add(add(add(way, [0, -1, 0], g.curl * 1.1 * ((u + 1) / steps) ** 1.5), round(a, 1), (g.curl * 0.5 * u) / steps), side, (wind * u) / steps));
      line.push(add(line.at(-1)!, turned, long / steps));
    }
    const born = 0.35 + 0.3 * (1 - out) + 0.1 * c();
    const hold = (u: number): Hold => ({ ...body(1), base, along: 0.04 + 0.96 * u });
    const thick = Math.min(g.thin, (wide * 2.4) / Math.sqrt(g.arms));
    tissue.tube(line, {
      sides: 7, radius: (u) => thick * (1 - (g.swell > 0.15 ? 0.45 : 0.8) * u + g.swell * Math.exp(-(((u - 0.88) / 0.12) ** 2))) * tip(u, 0.12), born: (u) => born + 0.25 * u, hold, hue: (u) => 0.4 + 0.6 * u ** 3, mark: (u) => 0.5 + 0.5 * Math.sin(u * 34),
    });
    for (let f = 0; f < g.feather; f++)
      for (const s of [-1, 1]) {
        const u = 0.12 + (0.86 * (f + 0.5)) / g.feather;
        const x = u * steps;
        const p = between(line[Math.floor(x)]!, line[Math.floor(x) + 1]!, x % 1);
        const ahead = unit(to(line[Math.floor(x)]!, line[Math.floor(x) + 1]!));
        const barb = g.barb * Math.sin(Math.PI * (0.12 + 0.85 * u));
        const end = add(add(p, side, s * barb), ahead, barb * 0.7);
        tissue.tube([p, between(p, end, 0.55), end], { sides: 3, radius: (v) => thick * 0.42 * (1 - 0.7 * v), born: () => born + 0.25 * u + 0.08, hold: () => hold(u), hue: () => 0.45 + 0.5 * Math.round(0.5 + 0.5 * Math.sin(u * 22)) });
      }
  }
}

const MESH = 150;
function mound(g: Genes<'mound'>, c: Chance, seed: number, tissue: Tissue): void {
  const s = signal(MESH, seed, g.feed, g.spots, g.grain);
  const bumps = Array.from({ length: 7 }, () => ({ way: unit([c() - 0.5, c() * 0.7, c() - 0.5]), high: g.lumps * (0.4 + c()) }));
  const first = tissue.points;
  const held = still(FOOT);
  for (let j = 0; j < MESH; j++)
    for (let i = 0; i < MESH; i++) {
      // a square laid on a disc, so that the folds are of one size all over
      const [x, y] = [(2 * i) / (MESH - 1) - 1, (2 * j) / (MESH - 1) - 1];
      const r = Math.max(Math.abs(x), Math.abs(y));
      const a = r === 0 ? 0 : Math.abs(x) > Math.abs(y) ? (x > 0 ? 0 : Math.PI) + (Math.PI / 4) * (y / x) : (y > 0 ? Math.PI / 2 : -Math.PI / 2) - (Math.PI / 4) * (x / y);
      const down = r * 1.85;
      const way: V = [Math.sin(down) * Math.cos(a), Math.cos(down), Math.sin(down) * Math.sin(a)];
      const mark = s[j * MESH + i]!;
      const edge = clamp((1 - r) * 8);
      const swell = 1 + bumps.reduce((m, b) => m + b.high * Math.max(0, dot(b.way, way)) ** 6, 0) + (g.relief * (mark - 0.4) * edge) / Math.min(g.wide, 1);
      tissue.point([way[0] * g.wide * swell, way[1] * g.tall * swell + 0.1 * g.tall, way[2] * g.wide * swell], FOOT, held, clamp(0.25 + 0.6 * way[1]), mark, 0.1);
      if (i + 1 < MESH && j + 1 < MESH) {
        const k = first + j * MESH + i;
        tissue.triangle(k, k + MESH, k + 1);
        tissue.triangle(k + 1, k + MESH, k + MESH + 1);
      }
    }
}

const SHEET = 96;
const INSIDE = [44, 42, 39, 35, 30, 25, 20]; // the rows of a tube that are seen again from within
function vase(g: Genes<'vase'>, c: Chance, seed: number, tissue: Tissue): void {
  const s = signal(SHEET, seed, g.feed, g.spots, g.grain);
  for (let k = 0; k < g.tubes; k++) {
    const a = k * GOLDEN + c() * 0.5;
    const out = k ? g.spread * Math.sqrt(k / g.tubes) + g.wide * 0.5 : 0;
    const tall = g.tall * (1 - 0.45 * (k / g.tubes)) * (0.8 + 0.35 * c());
    const wide = g.wide * (0.8 + 0.35 * c());
    const foot = round(a, out * 0.6);
    const line = smoothly([add(foot, [0, SUNK, 0]), add(round(a, out), [0, tall * 0.5, 0]), add(round(a, out + g.lean * tall * (k ? 1 : 0.2)), [0, tall, 0])], 46);
    // up the outside, over the lip, and down the inside
    const path = [...line, ...INSIDE.map((i) => line[i]!)];
    const last = path.length - 1;
    const [tiles, from] = [Math.max(1, Math.round((tall / (TURN * wide)) * 1.3)), c() * SHEET];
    const on = (t: number, turn: number): number => read(s, SHEET, turn * SHEET, from + Math.min(t * last, 46) / 46 * tiles * SHEET);
    const full = (up: number): number => wide * (0.72 + 0.2 * Math.sin(Math.PI * up) + g.flare * 0.35 * up * up) * (1 + 0.5 * Math.exp(-up * 14));
    const start = 0.3 * (k / g.tubes);
    tissue.tube(path, {
      sides: 44, lip: 46,
      radius: (t, turn) => {
        const row = Math.round(t * last);
        return row <= 46 ? full(row / 46) + g.relief * (on(t, turn) - 0.3) * clamp((46 - row) / 3) : full(INSIDE[row - 47]! / 46) * 0.8;
      },
      born: (t) => start + 0.6 * Math.min(1, (t * last) / 46), hold: () => still(FOOT), hue: (t) => (t * last > 47 ? 0 : 0.15 + 0.85 * ((t * last) / 47) ** 2), mark: (t, turn) => (t * last > 46 ? 0 : on(t, turn)),
    });
  }
}

/** The skeleton of a reef, turned over: its wide and open end is above. */
function glass(k: Extract<Rooted, { habit: 'glass' }>, tissue: Tissue): void {
  const skeleton = surely(k.silica!);
  const { position: p, from, born, kind, index } = laced(skeleton, { rings: 3, sides: 8 });
  let [low, high] = [Infinity, -Infinity];
  for (let i = 1; i < p.length; i += 3) [low, high] = [Math.min(low, -p[i]!), Math.max(high, -p[i]!)];
  const scale = k.genes.tall / (high - low);
  const turned = (a: Float32Array, i: number): V => [a[i * 3]! * scale, (-a[i * 3 + 1]! - low) * scale + SUNK, -a[i * 3 + 2]! * scale];
  const first = tissue.points;
  for (let i = 0; i < born.length; i++) {
    const at = turned(p, i);
    tissue.point(at, turned(from, i), still(FOOT), kind[i * 2]! > 0.5 ? 1 : 0.2 + (0.6 * at[1]) / k.genes.tall, kind[i * 2 + 1]!, (0.9 * born[i]!) / skeleton.steps);
  }
  for (let i = 0; i < index.length; i += 3) tissue.triangle(first + index[i]!, first + index[i + 1]!, first + index[i + 2]!);
}

const GROW: { [H in Habit]: (k: Extract<Rooted, { habit: H }>, c: Chance, tissue: Tissue) => void } = {
  branch: (k, c, t) => branch(k.genes, c, t), frond: (k, c, t) => frond(k.genes, c, t), crown: (k, c, t) => crown(k.genes, c, t),
  mound: (k, c, t) => mound(k.genes, c, k.seed, t), vase: (k, c, t) => vase(k.genes, c, k.seed, t), glass: (k, _, t) => glass(k, t),
};
export function bodyOf(k: Rooted): Flesh {
  const tissue = new Tissue();
  (GROW[k.habit] as (k: Rooted, c: Chance, t: Tissue) => void)(k, chance(k.seed * 31 + 7), tissue);
  return tissue.flesh();
}
