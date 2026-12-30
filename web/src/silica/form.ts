// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The form a skeleton grows on: a small tree, like the formulas of images, read as the distance to a surface.
import { clamp } from './space';

/** A name, its numbers, then the forms inside it. */
export type Form = [string, ...(number | Form)[]];
type Field = (x: number, y: number, z: number) => number;
/** `d` is the distance to the surface, less than 0 inside; `keep` says where there may be any, so that a form can be open. */
export type Solid = { d: Field; keep: (x: number, y: number, z: number) => boolean };
type Node = { ranges: [number, number][]; inside: number; read: (n: number[], of: Solid[]) => Partial<Solid> & { d: Field } };

const { hypot, sin, cos, atan2, abs, max, min, PI, sqrt, round } = Math;
const everywhere = (): boolean => true;
const meld = (a: number, b: number, k: number): number => {
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - h * h * k * 0.25;
};
const along = <T>(n: number, f: (t: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i / n));

type Bead = [x: number, y: number, z: number, thick: number];
const G = 8;
/** A tube around a curve given by points, each with a thickness of its own. */
function tube(points: Bead[], closed: boolean): Field {
  const n = points.length;
  const last = closed ? n : n - 1;
  // stretches of the curve that are too far away are not looked at
  const balls: Bead[] = [];
  for (let i = 0; i < last; i += G) {
    const some = Array.from({ length: min(G, last - i) + 1 }, (_, k) => points[(i + k) % n]!);
    const m = some[some.length >> 1]!;
    balls.push([m[0], m[1], m[2], max(...some.map((p) => hypot(p[0] - m[0], p[1] - m[1], p[2] - m[2]) + p[3]))]);
  }
  return (x, y, z) => {
    let best = 1e9;
    balls.forEach((c, g) => {
      const far = best + c[3];
      const [dx, dy, dz] = [x - c[0], y - c[1], z - c[2]];
      if (dx * dx + dy * dy + dz * dz > far * far) return;
      for (let i = g * G; i < min(last, g * G + G); i++) {
        const a = points[i]!;
        const b = points[(i + 1) % n]!;
        const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const [px, py, pz] = [x - a[0], y - a[1], z - a[2]];
        const t = clamp((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz));
        const [ex, ey, ez] = [px - ux * t, py - uy * t, pz - uz * t];
        best = min(best, sqrt(ex * ex + ey * ey + ez * ez) - (a[3] + (b[3] - a[3]) * t));
      }
    });
    return best;
  };
}

/** Every form there is: how far each of its numbers goes, how many others it holds, and how it is read. */
export const FORMS: Record<string, Node> = {
  ball: { ranges: [[0.35, 1]], inside: 0, read: ([r]) => ({ d: (x, y, z) => hypot(x, y, z) - r! }) },
  egg: { ranges: [[0.4, 1], [0.3, 1.7]], inside: 0, read: ([r, tall]) => ({ d: (x, y, z) => (hypot(x / r!, y / (r! * tall!), z / r!) - 1) * r! * min(1, tall!) }) },
  ring: { ranges: [[0.5, 0.85], [0.14, 0.42]], inside: 0, read: ([wide, r]) => ({ d: (x, y, z) => hypot(hypot(x, z) - wide!, y) - r! }) },
  rod: { ranges: [[0.4, 1], [0.1, 0.3]], inside: 0, read: ([l, r]) => ({ d: (x, y, z) => hypot(x - clamp(x, 0, l), y, z) - r! * (1 - 0.55 * clamp(x / l!)) }) },
  box: {
    ranges: [[0.4, 0.75], [0.05, 0.3]],
    inside: 0,
    read: ([s, soft]) => ({
      d: (x, y, z) => {
        const [a, b, c] = [x, y, z].map((v) => abs(v) - s! + soft!) as [number, number, number];
        return hypot(max(a, 0), max(b, 0), max(c, 0)) + min(max(a, b, c), 0) - soft!;
      },
    }),
  },
  knot: {
    ranges: [[2, 3], [3, 5], [0.12, 0.24]],
    inside: 0,
    read: ([a, b, r]) => {
      const p = round(a!);
      const q = round(b!) + (round(b!) % p ? 0 : 1);
      const bead = (t: number): Bead => {
        const turn = t * 2 * PI;
        const wide = 0.68 + 0.3 * cos(q * turn);
        return [wide * cos(p * turn), 0.36 * sin(q * turn), wide * sin(p * turn), r!];
      };
      return { d: tube(along(150, bead), true) };
    },
  },
  helix: {
    ranges: [[1, 3], [0.8, 2], [0.4, 0.65], [0.12, 0.22]],
    inside: 0,
    read: ([strands, turns, wide, r]) => {
      const some = along(round(strands!), (s) =>
        tube(along(70, (t): Bead => {
          const a = t * turns! * 2 * PI + s * 2 * PI;
          return [wide! * cos(a), 2.3 * t - 1.13, wide! * sin(a), r! * (0.55 + 0.45 * sin(PI * min(1, t * 1.02 + 0.01)))];
        }), false));
      return { d: (x, y, z) => some.reduce((best, f) => min(best, f(x, y, z)), 1e9) };
    },
  },
  // a spiral of chambers, each larger than the one before
  chambers: {
    ranges: [[10, 30], [1.05, 1.2], [0.45, 0.8], [0, 0.6]],
    inside: 0,
    read: ([many, grow, turn, rise]) => {
      const c: Bead[] = [];
      for (let i = 0, a = 0, s = 1; i < round(many!); i++, a += turn!, s *= grow!) c.push([s * cos(a) * 1.05, -rise! * s * 1.5, s * sin(a) * 1.05, s * 0.47]);
      const low = [0, 1, 2].map((k) => min(...c.map((p) => p[k]! - p[3])));
      const high = [0, 1, 2].map((k) => max(...c.map((p) => p[k]! + p[3])));
      const f = 2.35 / max(...high.map((h, k) => h - low[k]!));
      const all = c.map((p) => p.map((v, k) => (k < 3 ? v - (low[k]! + high[k]!) / 2 : v) * f) as Bead);
      return { d: (x, y, z) => all.reduce((best, p) => meld(best, hypot(x - p[0], y - p[1], z - p[2]) - p[3], p[3] * 0.32), 1e9) };
    },
  },
  // chambers on one axis, open below, as many radiolarians are
  tower: {
    ranges: [[2, 5], [0.35, 0.9], [0.1, 0.5]],
    inside: 0,
    read: ([many, flare, waist]) => {
      const n = round(many!);
      const radius = (y: number): number => {
        const t = clamp((1.1 - y) / 2.1);
        return (0.1 + (0.35 + flare!) * t ** 0.8 * (1 - 0.12 * t)) * (1 - waist! * 0.5 * (1 - abs(sin(PI * (n * t ** 0.75))) ** 0.6));
      };
      return { d: (x, y, z) => max((hypot(x, z) - radius(y)) * 0.75, y - 1.12, -1.3 - y), keep: (_, y) => y > -0.98 };
    },
  },
  // the endless surface without edges that some butterflies and sea urchins build, inside a ball
  maze: {
    ranges: [[3.2, 6], [-0.5, 0.5]],
    inside: 0,
    read: ([f, bias]) => ({
      d: (x, y, z) => (sin(f! * x) * cos(f! * y) + sin(f! * y) * cos(f! * z) + sin(f! * z) * cos(f! * x) - bias!) / (f! * 1.5),
      keep: (x, y, z) => hypot(x, y, z) < 1.12,
    }),
  },
  // what is done to other forms
  round: {
    ranges: [[3, 8]],
    inside: 1,
    read: ([n], [a]) => {
      const s = (2 * PI) / round(n!);
      return {
        d: (x, y, z) => {
          const t = atan2(z, x);
          const r = hypot(x, z);
          const u = t - s * round(t / s);
          return a!.d(r * cos(u), y, r * sin(u));
        },
        keep: a!.keep,
      };
    },
  },
  out: { ranges: [[0.2, 0.7]], inside: 1, read: ([o], [a]) => ({ d: (x, y, z) => a!.d(x - o!, y, z) }) },
  tip: { ranges: [[0, 1.6]], inside: 1, read: ([t], [a]) => ({ d: (x, y, z) => a!.d(x * cos(t!) + y * sin(t!), y * cos(t!) - x * sin(t!), z) }) },
  twist: {
    ranges: [[-2.5, 2.5]],
    inside: 1,
    read: ([k], [a]) => ({
      d: (x, y, z) => {
        const [c, s] = [cos(k! * y), sin(k! * y)];
        return a!.d(x * c - z * s, y, x * s + z * c) / (1 + abs(k!) * 0.35);
      },
      keep: a!.keep,
    }),
  },
  wave: { ranges: [[0.02, 0.14], [3, 9]], inside: 1, read: ([amp, f], [a]) => ({ d: (x, y, z) => (a!.d(x, y, z) + amp! * sin(f! * x) * sin(f! * y) * sin(f! * z)) / (1 + amp! * f! * 0.5), keep: a!.keep }) },
  open: { ranges: [[-0.8, 0.2]], inside: 1, read: ([h], [a]) => ({ d: a!.d, keep: (x, y, z) => y > h! && a!.keep(x, y, z) }) },
  join: { ranges: [[0.05, 0.5]], inside: 2, read: ([k], [a, b]) => ({ d: (x, y, z) => meld(a!.d(x, y, z), b!.d(x, y, z), k!), keep: (x, y, z) => a!.keep(x, y, z) && b!.keep(x, y, z) }) },
};

export const numbers = ([name, ...rest]: Form): number[] => rest.slice(0, FORMS[name]!.ranges.length) as number[];
export const inside = ([name, ...rest]: Form): Form[] => rest.slice(FORMS[name]!.ranges.length) as Form[];

export function solid(f: Form): Solid {
  if (!FORMS[f[0]]) throw new Error(`no form called ${f[0]}`);
  return { keep: everywhere, ...FORMS[f[0]]!.read(numbers(f), inside(f).map(solid)) };
}
