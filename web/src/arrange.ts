// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Where relatives sit around an image in the close-up and in the family tree. Nothing here draws or moves.

export type Kin = {
  parents: (id: string) => string[];
  children: (id: string) => string[];
  /** The images shown together with this one, itself included, in their order. */
  brood: (id: string) => string[];
};
export type View = { image: string; tree: boolean };
/** A centre, a size, how much of the membrane is seen (0 is a full rectangle) and which lies on top. */
export type Spot = { x: number; y: number; w: number; h: number; k: number; z: number };
type Field = { width: number; height: number; shape: number };

const NARROW = 620;
const GAP = 12;

/** The image in the middle, its brood at the sides, its children above and its parents below, shrinking with distance. */
export function around(id: string, kin: Kin, { width: W, height: H, shape }: Field): Map<string, Spot> {
  const narrow = W < NARROW;
  const h = narrow ? Math.min((W * 0.68) / Math.min(1, shape), H * 0.46) : Math.min(H * 0.54, (W * 0.52) / shape);
  const w = Math.min(h * shape, W * (narrow ? 0.68 : 0.52));
  const spots = new Map<string, Spot>([[id, { x: W / 2, y: H / 2, w, h: w / shape, k: 0.04, z: 50 }]]);
  const brood = kin.brood(id);
  const at = brood.indexOf(id);
  const first = Math.min(Math.max((W - w) / 4, narrow ? 84 : 0), h * 0.66);
  for (const d of [-1, 1]) {
    let [edge, size] = [w / 2 + 16, first];
    for (let j = 1; at >= 0 && brood[at + d * j]; j++) {
      spots.set(brood[at + d * j]!, { x: W / 2 + d * (edge + size / 2), y: H / 2 + j * j * 5, w: size, h: size, k: 1, z: 40 - j });
      edge += size + GAP * 0.8 ** j;
      size *= 0.6;
    }
  }
  const row = (ids: string[], y: number, size: number): void => {
    const middle = (ids.length - 1) / 2;
    const sizes = ids.map((_, j) => size * 0.78 ** Math.floor(Math.abs(j - middle)));
    const sum = sizes.reduce((a, b) => a + b + GAP, -GAP);
    const fit = Math.min(1, (W * 0.94) / sum);
    let x = W / 2 - (sum * fit) / 2;
    ids.forEach((n, j) => {
      const m = sizes[j]! * fit;
      if (!spots.has(n)) spots.set(n, { x: x + m / 2, y, w: m, h: m, k: 1, z: 20 });
      x += m + GAP * fit;
    });
  };
  const free = (H - w / shape) / 2;
  row(kin.children(id), free * 0.5, free * 0.7);
  row(kin.parents(id), H - free * 0.5, free * 0.7);
  return spots;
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
export function descent(id: string, kin: Kin, { width: W, height: H, shape }: Field): Map<string, Spot> {
  const rows = ancestry(id, kin);
  const n = rows.length - 1;
  const top = Math.min(H * 0.4, (W * 0.6) / shape);
  const unit = (H - top - 24) / (n ? (1 - SHRINK ** n) / (1 - SHRINK) : 1);
  const spots = new Map<string, Spot>([[id, { x: W / 2, y: 12 + top / 2, w: top * shape, h: top, k: 0.04, z: 50 }]]);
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

export const arrange = (v: View, kin: Kin, f: Field): Map<string, Spot> => (v.tree ? descent(v.image, kin, f) : around(v.image, kin, f));

/** Between two arrangements. What belongs to one only grows from, or shrinks to, a point nearby. */
export function between(a: Map<string, Spot>, b: Map<string, Spot>, t: number): Map<string, Spot & { seen: number }> {
  const mix = (p: number, q: number): number => p + (q - p) * t;
  const small = (s: Spot): Spot => ({ ...s, w: s.w * 0.2, h: s.h * 0.2 });
  return new Map(
    [...new Set([...a.keys(), ...b.keys()])].map((id) => {
      const [p, q] = [a.get(id), b.get(id)];
      const [u, v] = [p ?? small(q!), q ?? small(p!)];
      const spot = { x: mix(u.x, v.x), y: mix(u.y, v.y), w: mix(u.w, v.w), h: mix(u.h, v.h), k: mix(u.k, v.k), z: Math.round(mix(u.z, v.z)) };
      return [id, { ...spot, seen: p && q ? 1 : p ? 1 - t : t }];
    }),
  );
}
