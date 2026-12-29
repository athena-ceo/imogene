// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What drops into the warm pond, and where each one floats. The server knows which parts come back in the images that were
// chosen; whether a part is worth looking at when it is alone can only be seen, and so is decided here.
import { type Stirring, type Symbiont, api } from './api';
import { type Look, difference, fault } from './drawing/checks';
import { looks } from './studio';

const APART = 0.12; // two that look more alike than this are too alike to be in the pond together
const RICH = { contrast: 0.11, detail: 0.014 }; // an interesting one has more to it than an image that is only not dull

/** The best of what could drop in, at most as many as there is room for: the popular ones first, then whatever is rich and
 * unlike the others. `there` are those in the pond. */
export function best(found: { popular: boolean; look: Look }[], there: Look[], room: number): number[] {
  const chosen: number[] = [];
  const others = [...there];
  const take = (i: number): void => {
    chosen.push(i);
    others.push(found[i]!.look);
  };
  const far = (l: Look): number => Math.min(1, ...others.map((o) => difference(l, o)));
  const good = (i: number): boolean => !fault(found[i]!.look) && far(found[i]!.look) > APART;
  const all = found.map((_, i) => i);
  for (const i of all) if (found[i]!.popular && chosen.length < room && good(i)) take(i);
  const rest = all.filter((i) => !found[i]!.popular && found[i]!.look.contrast > RICH.contrast && found[i]!.look.detail > RICH.detail);
  while (chosen.length < room) {
    const left = rest.filter((i) => !chosen.includes(i) && good(i));
    if (!left.length) break;
    take(left.reduce((a, b) => (far(found[b]!.look) > far(found[a]!.look) ? b : a)));
  }
  return chosen;
}

/** Let what the last choices made popular or interesting drop in. Null when nothing was chosen since the last time. */
export async function stir(): Promise<Symbiont[] | null> {
  const { room, proposed }: Stirring = await api.stirring();
  if (!room) return null;
  const there = await api.pond();
  const seen = await looks([...proposed, ...there].map(({ image }) => ({ tree: image.tree, photos: [] })));
  const found = proposed.map((p, i) => ({ popular: p.popular, look: seen[i]! }));
  return api.drop(best(found, seen.slice(proposed.length), room).map((i) => proposed[i]!.formula));
}

// ---- where they float

export type Spot = { x: number; y: number; d: number };
export const FLAT = 0.86; // height of one for a width of 1
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** A place for each, larger the more images it lives in, nobody on anybody: they begin as the seeds of a flower head, and
 * push each other apart. The same pond always looks the same. */
export function float(living: number[], width: number, height: number): Spot[] {
  const n = living.length;
  const wanted = living.map((many) => 70 + Math.sqrt(many) * 17);
  // together they cover two fifths of the water at most, so that there is some between them
  const area = wanted.reduce((sum, d) => sum + d * d * FLAT, 0);
  const scale = Math.min(width < 620 ? 0.62 : 1, Math.sqrt((0.4 * width * height) / Math.max(1, area)));
  const spots = wanted.map((d, i): Spot => {
    const [r, a] = [Math.sqrt((i + 0.5) / n) * 0.36, i * GOLDEN + 2.2];
    return { x: width * (0.5 + r * Math.cos(a)), y: height * (0.48 + r * Math.sin(a)), d: d * scale };
  });
  for (let round = 0; round < 160; round++) {
    spots.forEach((a, i) => {
      for (const b of spots.slice(0, i)) {
        const [dx, dy] = [a.x - b.x || 0.01, (a.y - b.y) / FLAT];
        const [far, near] = [Math.hypot(dx, dy), (a.d + b.d) / 2 + 26 * scale];
        if (far >= near) continue;
        const push = (near - far) / 2 / far;
        a.x += dx * push;
        b.x -= dx * push;
        a.y += dy * push * FLAT;
        b.y -= dy * push * FLAT;
      }
    });
    // the pond is round
    for (const s of spots) {
      const [w, h] = [width / 2 - s.d / 2 - 14, height / 2 - (s.d * FLAT) / 2 - 14];
      const [dx, dy] = [(s.x - width / 2) / w, (s.y - height / 2) / h];
      const out = Math.hypot(dx, dy);
      if (out > 0.94) [s.x, s.y] = [width / 2 + ((dx * w) / out) * 0.94, height / 2 + ((dy * h) / out) * 0.94];
    }
  }
  return spots;
}
