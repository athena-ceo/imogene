// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Where the images of a generation sit: together, as a flower around one of them, behind one alone, or as the family
// tree of one. Nothing here draws or moves.

export type Kin = { parents: (id: string) => string[] };
/** Who descends from whom among these images; a parent that is not one of them is left out. */
export function kinOf(images: { id: string; parents: string[] }[]): Kin {
  const known = new Map(images.map((i) => [i.id, i.parents]));
  return { parents: (id) => (known.get(id) ?? []).filter((p) => known.has(p)) };
}

/** A centre, a size, how much of the membrane is seen (0 is a full rectangle) and which lies on top. */
export type Spot = { x: number; y: number; w: number; h: number; k: number; z: number };
export type Spots = Map<string, Spot>;
/** `even`: all about as large as one another, where none is to be seen before another and there may be many. */
export type Field = { width: number; height: number; shape: number; even?: boolean };

const NARROW = 560;
const LOW = 340;
const GAP = 9;
const GOLD = Math.PI * (3 - Math.sqrt(5));
const FILLED = 0.66; // of the room, by all of them together
const HEART = 200; // on top of every other

/** Layouts are made where images are round: there, what is across is divided by the shape of an image. */
type Disc = { x: number; y: number; r: number };
const spot = ({ x, y, r }: Disc, shape: number, k: number, z = Math.round(r)): Spot => ({ x: x * shape, y, w: r * 2 * shape, h: r * 2, k, z });

/** Nobody lies on anybody: what would is moved, and made a little smaller. */
function fit(discs: Disc[], V: number, H: number): Disc[] {
  for (let round = 0; round < 40; round++)
    discs.forEach((a, i) => {
      for (const b of discs.slice(0, i)) {
        const [dx, dy] = [a.x - b.x, a.y - b.y];
        const d = Math.hypot(dx, dy) || 1;
        const over = (a.r + b.r + GAP - d) * 0.35;
        if (over <= 0) continue;
        const [px, py] = [((dx / d) * over) / 2, ((dy / d) * over) / 2];
        Object.assign(a, { x: a.x + px, y: a.y + py, r: Math.max(14, a.r - over * 0.12) });
        Object.assign(b, { x: b.x - px, y: b.y - py, r: Math.max(14, b.r - over * 0.12) });
      }
      a.x = Math.min(V - a.r - 5, Math.max(a.r + 5, a.x));
      a.y = Math.min(H - a.r - 5, Math.max(a.r + 5, a.y));
    });
  return discs;
}

/** All of them together, as the seeds of a sunflower: a golden angle apart. */
export function head(ids: string[], { width, height: H, shape, even }: Field): Spots {
  const V = width / shape;
  const share = even ? Math.sqrt((V * H * FILLED) / (ids.length * Math.PI)) : Infinity;
  const seeds = ids.map((_, i) => {
    const far = 0.86 * Math.sqrt((i + 0.45) / (ids.length + 0.2));
    return { x: (V / 2) * (1 + far * Math.cos(i * GOLD)), y: (H / 2) * (1 + far * Math.sin(i * GOLD)), r: Math.min(H * 0.21, V * 0.21, share) };
  });
  return new Map(fit(seeds, V, H).map((s, i) => [ids[i]!, spot(s, shape, 1)]));
}

/** The others, in the order in which they stand around one, so that each becomes the petal nearest to where it was. */
export function petalsOf(ids: string[], heart: string, f: Field): string[] {
  const at = head(ids, f);
  const angle = (id: string): number => Math.atan2(at.get(id)!.y - f.height / 2, (at.get(id)!.x - f.width / 2) / f.shape);
  return ids.filter((id) => id !== heart).sort((a, b) => angle(a) - angle(b));
}

/** Where the petals can be, from the middle, and the size of the heart. */
function calyx(n: number, turn: number, V: number, H: number, W: number): { places: [number, number][]; heart: number; petal: number } {
  const low = H < LOW;
  if (W < NARROW || low) {
    // two rows of petals in zigzag, on both sides of the heart; `along` the rows, and across them
    const [along, across] = low ? [H, V] : [V, H];
    const petal = Math.min(along * 0.1, across * 0.062);
    const heart = Math.min(along * (low ? 0.48 : 0.4), across / 2 - petal * 4 - 14);
    const first = Math.ceil(n / 2);
    const places = Array.from({ length: n }, (_, i): [number, number] => {
      const before = i < first;
      const many = before ? first : n - first;
      const j = before ? i : n - 1 - i;
      const a = petal + 6 + (along - 2 * petal - 12) * (many > 1 ? j / (many - 1) : 0.5) - along / 2;
      const b = (Math.min(across / 2, heart + petal * 4 + 22) - petal - 5 - (j % 2 ? petal * 1.72 : 0)) * (before ? -1 : 1);
      return low ? [b, a] : [a, b];
    });
    const by = Math.round(turn * n);
    return { places: places.map((_, i) => places[(((i + by) % n) + n) % n]!), heart, petal };
  }
  const petal = Math.min(H * 0.11, V * 0.075);
  const heart = Math.min(H / 2 - petal * 2 - 24, V * 0.3);
  // evenly along a rounded rectangle, which leaves the corners of the screen less empty than an ellipse
  const bend = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.75;
  const STEPS = 720;
  const line = Array.from({ length: STEPS + 1 }, (_, i): [number, number] => {
    const a = (i / STEPS) * 2 * Math.PI - Math.PI;
    return [bend(Math.cos(a)) * (V / 2 - petal - 6), bend(Math.sin(a)) * (H / 2 - petal - 6)];
  });
  const far = [0];
  line.slice(1).forEach(([x, y], i) => far.push(far[i]! + Math.hypot(x - line[i]![0], y - line[i]![1])));
  const places = Array.from({ length: n }, (_, i) => {
    const want = ((((i / n + turn) % 1) + 1) % 1) * far[STEPS]!;
    return line[Math.max(0, far.findIndex((l) => l >= want))]!;
  });
  return { places, heart, petal };
}

/** One image at the heart, the others its petals, which `turn` by a part of a whole turn. */
export function flower(heart: string, petals: string[], turn: number, { width, height: H, shape }: Field): Spots {
  const V = width / shape;
  const { places, ...size } = calyx(petals.length, turn, V, H, width);
  const spots: Spots = new Map([[heart, spot({ x: V / 2, y: H / 2, r: size.heart }, shape, 0.5, HEART)]]);
  petals.forEach((id, i) => spots.set(id, spot({ x: V / 2 + places[i]![0], y: H / 2 + places[i]![1], r: size.petal * (0.93 + ((i * 7) % 5) * 0.035) }, shape, 1)));
  return spots;
}

/** The heart alone, in a shape of its own, as large as it can be with nothing cut off. The petals wait beyond the edges. */
export function alone(heart: string, petals: string[], turn: number, f: Field, as = f.shape): Spots {
  const { width: W, height: H } = f;
  const w = Math.min(W - (W < NARROW ? 8 : 26), (H - 16) * as);
  return new Map(
    [...flower(heart, petals, turn, f)].map(([id, s]) => {
      if (id === heart) return [id, { x: W / 2, y: H / 2, w, h: w / as, k: 0.05, z: HEART }];
      const a = Math.atan2(s.y - H / 2, s.x - W / 2);
      return [id, { ...s, x: W / 2 + Math.cos(a) * (W * 0.62 + s.w), y: H / 2 + Math.sin(a) * (H * 0.75 + s.h) }];
    }),
  );
}

/** The nearest image in a direction, straight ahead rather than aside. */
export function neighbour(spots: Spots, from: string, [x, y]: [number, number]): string | undefined {
  const here = spots.get(from)!;
  const cost = (s: Spot): number => {
    const [dx, dy] = [s.x - here.x, s.y - here.y];
    const ahead = dx * x + dy * y;
    return ahead > 4 ? ahead + 1.6 * Math.abs(dx * y - dy * x) : Infinity;
  };
  return [...spots].filter(([id, s]) => id !== from && cost(s) < Infinity).sort((a, b) => cost(a[1]) - cost(b[1]))[0]?.[0];
}

/** Every ancestor, a row for each generation back. One that is reached by two ways sits in the farther row. */
export function ancestry(id: string, kin: Kin): string[][] {
  const depth = new Map([[id, 0]]);
  let layer = [id];
  for (let d = 1; layer.length; d++) {
    layer = [...new Set(layer.flatMap(kin.parents))];
    layer.forEach((n) => depth.set(n, d));
  }
  const rows: string[][] = [];
  for (const [n, d] of depth) (rows[d] ??= []).push(n);
  return rows;
}

const SHRINK = 0.84;

/** The family tree: the image on top, its ancestors below, smaller the further back. */
export function descent(id: string, kin: Kin, { width: W, height: H, shape }: Field): Spots {
  const rows = ancestry(id, kin);
  const n = rows.length - 1;
  const top = Math.min(H * 0.4, (W * 0.6) / shape);
  const unit = (H - top - 24) / (n ? (1 - SHRINK ** n) / (1 - SHRINK) : 1);
  const spots: Spots = new Map([[id, { x: W / 2, y: 12 + top / 2, w: top * shape, h: top, k: 0.04, z: HEART }]]);
  let y = 12 + top;
  rows.slice(1).forEach((row, d) => {
    const band = Math.min(unit, H * 0.3) * SHRINK ** d;
    // each ancestor sits under its children, then the row is spread so that none overlap
    const under = (p: string): number => {
      const xs = [...spots].filter(([c]) => kin.parents(c).includes(p)).map(([, s]) => s.x);
      return xs.reduce((a, b) => a + b, 0) / xs.length;
    };
    const line = row.map((p) => ({ p, wish: under(p), x: under(p) })).sort((a, b) => a.x - b.x);
    const m = Math.max(4, Math.min(band * 0.74, (W * 0.94) / line.length - 10));
    const gap = Math.max(m * 1.18, Math.min(m * 2.4, (W * 0.8) / line.length));
    line.forEach((e, i) => (e.x = i ? Math.max(e.x, line[i - 1]!.x + gap) : e.x));
    const middle = (line[0]!.x + line.at(-1)!.x) / 2;
    const aim = line.reduce((s, e) => s + e.wish, 0) / line.length;
    const span = (line.at(-1)!.x - line[0]!.x + m) / 2;
    const fit = Math.min(1, (W * 0.47) / span);
    const c = Math.max(span * fit + 8, Math.min(W - span * fit - 8, aim));
    for (const e of line) spots.set(e.p, { x: c + (e.x - middle) * fit, y: y + band * 0.58, w: m * fit, h: m * fit, k: 1, z: 30 - Math.min(d, 28) });
    y += band;
  });
  return spots;
}
