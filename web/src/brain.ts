// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The picture of a mind: a brain, and in it smooth organs joined by fibres. What the animal senses comes in from the world
// at the front and from its body below, and its urges go out at the back. Every word of a formula is a node on the way.
import { clamp } from './ecosystem/genes';
import { HEARD, type Mind, SENSES, type Sense, strength, type Thinking, URGES } from './ecosystem/mind';
import { isCall, type Thought, type Way } from './thought';

/** What comes from the world around it, from the top down. The other senses are of its own body. */
export const WORLD: readonly Sense[] = ['danger', 'prey', 'food', 'company', 'hidden', 'sheltered'];
export type Labels = { senses: Record<string, string>; urges: Record<string, string>; world: string; body: string };
/** The way to a part of a formula: which word after the name, at each step. */
export type Point = { x: number; y: number };
type Curve = readonly [number, number, number, number, number, number, number, number];
type Outside = { tag: Point & { side: CanvasTextAlign }; nerve: Curve };
export type Organ = Point & Outside & { is: 'sense' | 'urge'; k: number; name: string; world: boolean; lit: boolean };
export type Node = Point & { is: 'node'; urge: number; way: Way; part: readonly [string, ...Thought[]] };
type Fibre = { urge: number; part: Thought; curve: Curve; along: number };
export type Brain = { width: number; height: number; small: boolean; organs: Organ[]; nodes: Node[]; fibres: Fibre[]; ground: HTMLCanvasElement; labels: Labels };
/** What one looks at: an urge, and a part of its formula. */
export type Lit = { urge: number; way: Way | null };

export const SIGNS: Record<string, string> = { if: '?', '>': '>', add: '+', less: '−', mul: '×', max: '▲', min: '▼', and: '&', or: 'or', not: '!', rising: '↗' };
const NARROW = 700; // less, and the names beside a brain seen from its side would touch: it is seen from above
const BROAD = 440; // at most, seen from above
const SHELL = '#ffe6cf';
type Pair = readonly [number, number];

// on a field of 1000 by 575, or by 900 seen from above
const SIDE: Pair[] = [[92, 392], [66, 325], [82, 245], [135, 170], [215, 108], [320, 64], [440, 42], [560, 46], [675, 76], [775, 132], [852, 208], [896, 300], [896, 385], [850, 446], [770, 474], [690, 486], [610, 515], [520, 556], [420, 572], [325, 558], [262, 520], [222, 470], [160, 446]];
const TOP: Pair[] = [[500, 28], [640, 14], [790, 70], [900, 190], [958, 350], [966, 530], [925, 700], [820, 835], [660, 890], [500, 872], [340, 890], [180, 835], [75, 700], [34, 530], [42, 350], [100, 190], [210, 70], [360, 14]];
const BEHIND: Pair[] = [[690, 470], [780, 455], [868, 470], [902, 520], [880, 575], [810, 602], [735, 592], [694, 550]];
const PLACES: { side: Record<Sense, Pair>; top: Record<Sense, Pair> } = {
  side: { danger: [215, 140], prey: [158, 205], food: [132, 270], company: [132, 335], hidden: [160, 400], sheltered: [262, 455], ripe: [328, 505], hunger: [408, 524], hurt: [488, 518], tired: [562, 492], age: [628, 448] },
  top: { danger: [165, 205], company: [300, 130], prey: [430, 190], hidden: [560, 125], food: [690, 180], sheltered: [815, 245], hunger: [165, 700], hurt: [272, 770], tired: [380, 815], age: [488, 830], ripe: [595, 815] },
};
const GOALS: Record<'side' | 'top', Pair[]> = {
  side: [[690, 122], [782, 200], [822, 292], [795, 384], [700, 440]],
  top: [[770, 345], [835, 455], [840, 565], [790, 672], [700, 760]],
};
const ACROSS: Sense[] = ['danger', 'company', 'prey', 'hidden', 'food', 'sheltered']; // from left to right, seen from above
const BELOW: Record<'side' | 'top', Sense[]> = { side: ['ripe', 'hunger', 'hurt', 'tired', 'age'], top: ['hunger', 'hurt', 'tired', 'age', 'ripe'] };
const LEAN = [-14, -6, 0, 6, 6]; // so that the names of the urges stand apart

type Rim = Point & { w: number; nx: number; ny: number };
/** A closed line through some points, with the small swellings of a brain's surface, and the furrows between them. */
function ring(points: Pair[], bumps: number, deep: number): { line: Rim[]; furrows: Rim[] } {
  const n = points.length;
  const round: Pair[] = points.flatMap((_, i) =>
    Array.from({ length: 24 }, (_, k): Pair => {
      const t = k / 24;
      const [p, a, b, c] = [-1, 0, 1, 2].map((j) => points[(i + j + n) % n]!) as [Pair, Pair, Pair, Pair];
      const f = (j: 0 | 1): number => 0.5 * (2 * a[j] + (b[j] - p[j]) * t + (2 * p[j] - 5 * a[j] + 4 * b[j] - c[j]) * t * t + (3 * a[j] - p[j] - 3 * b[j] + c[j]) * t * t * t);
      return [f(0), f(1)];
    }),
  );
  const at = (i: number): Pair => round[(i + round.length) % round.length]!;
  const long = [0];
  for (let i = 1; i <= round.length; i++) long.push(long[i - 1]! + Math.hypot(at(i)[0] - at(i - 1)[0], at(i)[1] - at(i - 1)[1]));
  const all = long.at(-1)!;
  const line = round.map(([x, y], i): Rim => {
    const [dx, dy] = [at(i + 2)[0] - at(i - 2)[0], at(i + 2)[1] - at(i - 2)[1]];
    const l = Math.hypot(dx, dy) || 1;
    const s = (long[i]! / all) * bumps + 0.22 * Math.sin((long[i]! / all) * 31);
    const w = Math.abs(Math.sin(s * Math.PI));
    const m = deep * (w ** 0.55 - 1);
    return { x: x + (dy / l) * m, y: y - (dx / l) * m, w, nx: dy / l, ny: -dx / l };
  });
  const furrows = line.filter((p, i) => p.w < 0.2 && p.w < line[(i + 1) % line.length]!.w && p.w <= line.at(i - 1)!.w);
  return { line, furrows };
}

const trace = (g: CanvasRenderingContext2D, line: Point[]): void => {
  g.beginPath();
  for (const { x, y } of line) g.lineTo(x, y);
  g.closePath();
};
const follow = (g: CanvasRenderingContext2D, [x, y, ...rest]: Curve): void => {
  g.beginPath();
  g.moveTo(x, y);
  g.bezierCurveTo(...rest);
};
const on = ([ax, ay, bx, by, cx, cy, dx, dy]: Curve, t: number): Point => {
  const u = 1 - t;
  const [a, b, c, d] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return { x: a * ax + b * bx + c * cx + d * dx, y: a * ay + b * by + c * cy + d * dy };
};
/** A smooth, uneven blob. */
function blob(g: CanvasRenderingContext2D, { x, y }: Point, r: number, seed: number): void {
  const n = 7;
  const q = Array.from({ length: n }, (_, i): Pair => {
    const a = (i / n) * 2 * Math.PI + seed;
    const m = r * (1 + 0.1 * Math.sin(seed * 3 + i * 2.4));
    return [x + Math.cos(a) * m * 1.12, y + Math.sin(a) * m * 0.92];
  });
  g.beginPath();
  q.forEach(([px, py], i) => {
    const [bx, by] = q[(i + 1) % n]!;
    if (!i) g.moveTo((q[n - 1]![0] + px) / 2, (q[n - 1]![1] + py) / 2);
    g.quadraticCurveTo(px, py, (px + bx) / 2, (py + by) / 2);
  });
  g.closePath();
}
const font = (size: number, title = false): string => `${size}px ${title ? 'Federo,serif' : '"Alegreya Sans",sans-serif'}`;
const ratio = (): number => Math.min(2, devicePixelRatio || 1);

/** Where everything is, for so wide a place. `idle` are the urges that this animal has no use for. */
export function brain(mind: Mind, idle: readonly number[], width: number, labels: Labels): Brain {
  const small = width < NARROW;
  const seen = small ? 'top' : 'side';
  // the names stand outside, so the brain has the room they leave
  const g = document.createElement('canvas').getContext('2d')!;
  const longest = (names: string[], letters: string): number => ((g.font = letters), Math.max(...names.map((n) => g.measureText(n).width)));
  const [before, after] = [small ? 8 : longest(WORLD.map((s) => labels.senses[s]!), font(18)) + 42, longest(Object.values(labels.urges), font(small ? 19 : 25, true)) + (small ? 18 : 40)];
  const wide = Math.min(small ? BROAD : width * 0.71, width - before - after);
  const tall = small ? 430 : wide * 0.7;
  const [left, top] = [before + (width - before - after - wide) / 2, small ? 84 : 40];
  const height = Math.round(small ? top + tall + 66 : top + tall * 0.985 + 74);
  const [kx, ky] = [wide / 1000, tall / (small ? 900 : 575)];
  const P = ([x, y]: Pair): Point => ({ x: left + x * kx, y: top + y * ky });
  const place = (s: Sense): Point => P(PLACES[seen][s]);

  // the names of what comes from its body stand in a row, each as near to its organ as the others allow
  g.font = font(small ? 15 : 18);
  const row = BELOW[seen];
  const room = row.map((s) => g.measureText(labels.senses[s]!).width);
  const stands = row.map((s) => place(s).x);
  for (let k = 0; k < 60; k++)
    for (let i = 0; i < row.length - 1; i++) {
      const lacks = (room[i]! + room[i + 1]!) / 2 + (small ? 14 : 20) - (stands[i + 1]! - stands[i]!);
      if (lacks > 0) (stands[i]! -= lacks / 2), (stands[i + 1]! += lacks / 2);
    }
  const over = Math.max(0, 14 + room[0]! / 2 - stands[0]!) || Math.min(0, width - 14 - room.at(-1)! / 2 - stands.at(-1)!);

  const senses = SENSES.map((s, k): Organ => {
    const world = WORLD.includes(s);
    const { x, y } = place(s);
    const base = { is: 'sense', k, name: s, world, lit: false, x, y } as const;
    if (!world) {
      const tag = { x: stands[row.indexOf(s)]! + over, y: height - (small ? 40 : 42), side: 'center' as const };
      return { ...base, tag, nerve: [tag.x, tag.y - 12, tag.x, tag.y - 34, x, y + 26, x, y] };
    }
    if (small) {
      const n = ACROSS.indexOf(s);
      const half = g.measureText(labels.senses[s]!).width / 2 + 10;
      const tag = { x: Math.min(width - half, Math.max(half, 34 + (n * (width - 72)) / 5)), y: n % 2 ? 48 : 20, side: 'center' as const };
      return { ...base, tag, nerve: [tag.x, tag.y + 11, tag.x, y - 10, x, top - 6, x, y] };
    }
    const tag = { x: left - 26, y: y + (WORLD.indexOf(s) - 2) * 3, side: 'right' as const };
    return { ...base, tag, nerve: [left - 18, tag.y, left + 20, tag.y, x - 40, y, x, y] };
  });
  const urges = URGES.map((name, k): Organ => {
    const { x, y } = P(GOALS[seen][k]!);
    const tag = { x: left + wide + (small ? 10 : 26), y: y + (small ? 0 : LEAN[k]!), side: 'left' as const };
    return { is: 'urge', k, name, world: false, lit: !idle.includes(k), x, y, tag, nerve: [x, y, x + (small ? 20 : 50), y, tag.x - 30, tag.y, tag.x - (small ? 4 : 8), tag.y] };
  });
  const heard = [...senses, ...urges]; // in the order of HEARD

  const nodes: Node[] = [];
  const joins: { from: Point; to: Point; urge: number; part: Thought }[] = [];
  mind.urges.forEach((thought, urge) => {
    const goal = urges[urge]!;
    if (!goal.lit) return;
    const own: { part: Node['part']; way: Way; deep: number }[] = [];
    // from top to bottom, a node stands between what goes into it
    const walk = (part: Thought, way: Way): void => {
      if (!isCall(part)) return;
      const [, first, ...rest] = part;
      walk(first!, [...way, 1]);
      own.push({ part, way, deep: way.length });
      rest.forEach((t, i) => walk(t, [...way, i + 2]));
    };
    walk(thought, []);
    const step = Math.min(small ? 48 : 92, (goal.x - P([small ? 230 : 300, 0]).x) / Math.max(1, ...own.map((o) => o.deep + 1)));
    const lean = (P([0, small ? 480 : 290]).y - goal.y) * 0.22;
    const made = own.map(({ part, way, deep }, k): Node => ({ is: 'node', urge, part, way, x: goal.x - step * (deep + 1) - (small ? 4 : 10), y: goal.y + (k - (own.length - 1) / 2) * (small ? 26 : 34) + lean }));
    nodes.push(...made);
    const join = (part: Thought, way: Way, to: Point): void => {
      if (typeof part === 'number') return;
      if (typeof part === 'string') {
        const from = heard[HEARD.indexOf(part as Sense)]!;
        if (from.is === 'sense') from.lit = true;
        return void joins.push({ from, to, urge, part });
      }
      const from = made.find((n) => n.way.join() === way.join())!;
      joins.push({ from, to, urge, part });
      // what a sense feels and what grows in it both come from its organ
      if (part[0] === 'rising') return join(part[1]!, [...way, 1], from);
      (part.slice(1) as Thought[]).forEach((t, i) => join(t, [...way, i + 1], from));
    };
    join(thought, [], goal);
  });

  // nodes keep clear of each other and of the organs, and stay inside
  const [low, high] = [P(small ? [120, 270] : [230, 90]), P(small ? [800, 720] : [760, 455])];
  for (let k = 0; k < 160; k++)
    for (const n of nodes) {
      for (const o of [...nodes, ...heard]) {
        if (o === n) continue;
        const [dx, dy] = [n.x - o.x || 0.1, n.y - o.y || 0.1];
        const l = Math.hypot(dx, dy);
        const far = { node: small ? 29 : 40, urge: small ? 37 : 56, sense: small ? 26 : 38 }[o.is];
        if (l < far) (n.x += (dx / l) * (far - l) * 0.4), (n.y += (dy / l) * (far - l) * 0.4);
      }
      n.x = Math.min(high.x, Math.max(low.x, n.x));
      n.y = Math.min(high.y, Math.max(low.y, n.y));
    }

  const fibres = joins.map(({ from: a, to: b, urge, part }, k): Fibre => {
    const bend = (k % 2 ? 1 : -1) * (small ? 5 : 9);
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const back = 'is' in a && (a as Organ).is === 'urge'; // from one urge to another, it leaves towards the front and arrives from there
    const curve: Curve = back
      ? [a.x, a.y, a.x - 50, a.y + bend, b.x - 60, b.y - bend, b.x, b.y]
      : small
        ? [a.x, a.y, a.x + bend, a.y + dy * 0.5, b.x - bend, b.y - dy * 0.5, b.x, b.y]
        : [a.x, a.y, a.x + dx * 0.5, a.y + bend, b.x - dx * 0.45, b.y - bend, b.x, b.y];
    return { urge, part, curve, along: (k * 0.37) % 1 };
  });
  return { width, height, small, organs: heard, nodes, fibres, labels, ground: ground(width, height, small, P, kx, ky) };
}

/** What never moves: drawn once. */
function ground(width: number, height: number, small: boolean, P: (p: Pair) => Point, kx: number, ky: number): HTMLCanvasElement {
  const q = ratio();
  const own = Object.assign(document.createElement('canvas'), { width: width * q, height: height * q });
  const g = own.getContext('2d')!;
  g.scale(q, q);
  g.lineCap = g.lineJoin = 'round';
  const placed = (points: Pair[]): Pair[] => points.map((p) => [P(p).x, P(p).y]);
  const { line, furrows } = ring(placed(small ? TOP : SIDE), small ? 30 : 27, small ? 8 : 12);
  const EDGE = '#e6ac9f';
  const DARK = '#2e1c3377';
  if (!small) {
    const behind = ring(placed(BEHIND), 15, 4).line;
    trace(g, behind);
    g.fillStyle = '#5c384f';
    g.fill();
    g.save();
    g.clip();
    g.strokeStyle = DARK;
    g.lineWidth = 1.4;
    const c = P([690, 520]);
    for (let k = 1; k < 9; k++) {
      g.beginPath();
      g.ellipse(c.x, c.y, k * 25 * kx, k * 16 * ky, 0, 0, 7);
      g.stroke();
    }
    g.restore();
    trace(g, behind);
    g.strokeStyle = `${EDGE}77`;
    g.lineWidth = 2;
    g.stroke();
  }
  const light = g.createLinearGradient(0, P([0, 0]).y, 0, P([0, small ? 900 : 575]).y);
  for (const [at, colour] of [[0, '#7b4a5d'], [0.55, '#59354f'], [1, '#432a45']] as const) light.addColorStop(at, colour);
  g.save();
  trace(g, line);
  Object.assign(g, { shadowColor: '#0009', shadowBlur: 22, shadowOffsetY: 6, fillStyle: light });
  g.fill();
  g.restore();
  g.save();
  trace(g, line);
  g.clip();
  // furrows run in from the surface, and leave the middle calm
  furrows.forEach((p, k) => {
    const r = (small ? 18 : 28) + ((k * 37) % 5) * (small ? 4 : 7);
    const s = k % 2 ? 1 : -1;
    const [tx, ty] = [-p.ny * s, p.nx * s];
    const path = (o: number): void => {
      const at = (inward: number, along: number): Pair => [p.x - p.nx * r * inward + tx * r * along + o, p.y - p.ny * r * inward + ty * r * along + o];
      follow(g, [p.x + o, p.y + o, ...at(0.5, 0), ...at(0.8, -0.2), ...at(1, 0.55)]);
      g.stroke();
    };
    Object.assign(g, { lineWidth: 2.5, strokeStyle: DARK });
    path(0);
    Object.assign(g, { lineWidth: 1.2, strokeStyle: `${EDGE}30` });
    path(2);
  });
  if (small) {
    Object.assign(g, { lineWidth: 4, strokeStyle: DARK });
    g.beginPath();
    for (let y = 0; y <= 900; y += 20) {
      const p = P([500 + Math.sin(y / 60) * 7, y]);
      g.lineTo(p.x, p.y);
    }
    g.stroke();
  }
  g.restore();
  trace(g, line);
  Object.assign(g, { lineWidth: 2.5, strokeStyle: `${EDGE}cc` });
  g.stroke();
  return own;
}

/** The brain at a moment. `time` and `dt` are in seconds, and only move the lights on the fibres. */
export function draw(canvas: HTMLCanvasElement, b: Brain, { urges, now }: { urges: readonly Thought[]; now: Thinking }, lit: Lit, time: number, dt: number): void {
  const { width: W, height: H, small, organs, nodes, fibres, labels } = b;
  const q = ratio();
  if (canvas.width !== Math.round(W * q) || canvas.height !== Math.round(H * q)) Object.assign(canvas, { width: Math.round(W * q), height: Math.round(H * q) });
  const g = canvas.getContext('2d')!;
  g.setTransform(q, 0, 0, q, 0, 0);
  g.clearRect(0, 0, W, H);
  g.drawImage(b.ground, 0, 0, W, H);
  Object.assign(g, { lineCap: 'round', textBaseline: 'middle' });
  const much = (o: Organ): number => (o.is === 'sense' ? now.felt[o.k]! : o.lit ? strength(urges[o.k]!, now) : 0);
  const stroke = (colour: string, wide: number, alpha: number): void => {
    Object.assign(g, { strokeStyle: colour, lineWidth: wide, globalAlpha: alpha });
    g.stroke();
  };
  for (const o of organs) {
    const v = clamp(much(o));
    follow(g, o.nerve);
    stroke(o.is === 'urge' ? '#ee8f74' : o.world ? '#9fd0d8' : '#e8b98f', 1.5 + v * 3.5, o.lit ? 0.35 + 0.5 * v : 0.18);
  }
  for (const f of fibres.toSorted((x, y) => Number(x.urge === lit.urge) - Number(y.urge === lit.urge))) {
    const hot = f.urge === lit.urge;
    const v = clamp(strength(f.part, now));
    follow(g, f.curve);
    stroke('#1a1030', 3 + v * 6 + (hot ? 2 : 0), 0.35);
    stroke(hot ? SHELL : '#b7cf95', (hot ? 2.2 : 1.3) + v * (hot ? 5 : 3.5), (hot ? 0.6 : 0.2) + v * (hot ? 0.4 : 0.32));
    if (!hot || v < 0.03) continue;
    // one soft light goes along the fibres of the urge that is open, the faster the more they carry
    f.along = (f.along + dt * (0.12 + 0.4 * v)) % 1;
    const { x, y } = on(f.curve, f.along);
    const r = 6 + v * 7;
    const glow = g.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, '#fff6e8dd');
    glow.addColorStop(1, '#fff6e800');
    Object.assign(g, { globalAlpha: Math.sin(f.along * Math.PI), fillStyle: glow });
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  for (const o of organs) {
    const urge = o.is === 'urge';
    const v = much(o);
    const open = urge && o.k === lit.urge;
    const seed = urge ? o.k * 2 + 1 : o.k * 1.3;
    const whole = small ? 20 : 28; // as strong as by nature
    const r = urge ? Math.max(3.5, whole * Math.sqrt(v)) : (small ? 4 : 5) + v * (small ? 8 : 13);
    g.globalAlpha = o.lit ? 1 : 0.4;
    if (urge) {
      blob(g, o, whole, seed);
      g.fillStyle = '#22142c88';
      g.fill();
      stroke(open ? SHELL : '#f3d9c466', open ? 3.2 : 1.8, g.globalAlpha);
    }
    blob(g, o, r, seed + Math.sin(time / 1.9 + seed) * 0.07);
    const body = g.createRadialGradient(o.x - r * 0.4, o.y - r * 0.45, r * 0.1, o.x, o.y, r * 1.35);
    const [bright, dark] = urge ? ['#ffc4ab', '#cf4d32'] : o.world ? ['#d8f0ee', '#4f94a3'] : ['#ffe2b8', '#c98344'];
    body.addColorStop(0, bright);
    body.addColorStop(1, dark);
    g.fillStyle = body;
    g.fill();
    Object.assign(g, { globalAlpha: o.lit ? 1 : 0.5, textAlign: o.tag.side, fillStyle: urge ? (open ? '#fff1e2' : '#f3d9c4') : o.world ? '#c3e4e8' : '#f6d3b0', font: urge ? font(small ? 19 : 25, true) : font(small ? 15 : 18) });
    g.fillText((urge ? labels.urges : labels.senses)[o.name]!, o.tag.x, o.tag.y);
  }
  for (const n of nodes) {
    const hot = n.urge === lit.urge;
    const its = hot && lit.way?.join() === n.way.join();
    const v = clamp(strength(n.part, now));
    g.beginPath();
    g.arc(n.x, n.y, small ? 10 : 13, 0, 7);
    const between = ([a, c]: Pair): number => Math.round(a + (c - a) * v);
    Object.assign(g, { globalAlpha: hot ? 1 : 0.62, fillStyle: `rgb(${([[66, 255], [42, 222], [68, 194]] as Pair[]).map(between).join(' ')})` });
    g.fill();
    stroke(its ? '#ee6a4d' : hot ? SHELL : '#c9a79d', its ? 3.5 : 1.8, g.globalAlpha);
    Object.assign(g, { fillStyle: v > 0.5 ? '#3a1a24' : '#ffe9d8', textAlign: 'center', font: `700 ${font(small ? 13 : 16)}` });
    g.fillText(SIGNS[n.part[0]]!, n.x, n.y + 0.5);
  }
  Object.assign(g, { globalAlpha: 1, font: font(small ? 14 : 16), textAlign: 'left', fillStyle: '#9fd0d8' });
  if (!small) g.fillText(labels.world, 18, 24);
  const own = organs.filter((o) => o.is === 'sense' && !o.world).map((o) => o.tag.x);
  Object.assign(g, { textAlign: 'center', fillStyle: '#e8b98f' });
  g.fillText(labels.body, (Math.min(...own) + Math.max(...own)) / 2, H - 17);
}

/** Where a note of a size settles between two heights: near its node, where it hides least of what the urge is joined to. */
export function beside(b: Brain, node: Node, wide: number, tall: number, from: number, to: number): Point {
  const goal = b.organs.find((o) => o.is === 'urge' && o.k === node.urge)!;
  const points: [Point, number][] = [
    ...b.fibres.filter((f) => f.urge === node.urge).flatMap((f) => Array.from({ length: 9 }, (_, k): [Point, number] => [on(f.curve, k / 8), k % 8 ? 1 : 4])),
    [node, 60],
    [goal, 20],
    [{ x: goal.tag.x + 20, y: goal.tag.y }, 8],
  ];
  let [best, found] = [Infinity, { x: 8, y: from + 8 }];
  for (let x = 8; x <= b.width - wide - 8; x += 12)
    for (let y = from + 8; y <= to - tall - 8; y += 12) {
      let cost = Math.hypot(Math.max(x - node.x, 0, node.x - x - wide), Math.max(y - node.y, 0, node.y - y - tall)) / 14;
      for (const [p, worth] of points) if (p.x > x - 14 && p.x < x + wide + 14 && p.y > y - 14 && p.y < y + tall + 14) cost += worth;
      if (cost < best) [best, found] = [cost, { x, y }];
    }
  return found;
}
