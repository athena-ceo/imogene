// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// From genes to a body at rest: rows of rings along each part, held by springs, some of which are muscles.
import { cos, sin } from './exact';
import type { Creature, Part } from './genes';

type V = [number, number, number];
/** Three directions: to the right, up, and along the part. */
type Frame = { r: V; u: V; f: V };
export type Eye = { ring: number; size: number };
/** `rings` holds, for each: its half width, its half height, and the ring before it on its part, or -1. */
export type Body = {
  /** Four points to a ring: right, up, left, down. */
  points: Float64Array;
  rings: { w: number; h: number; before: number; limb: number }[];
  /** Two points, the length between them at rest, how soft it is, and what the rhythm does to it. */
  springs: { a: Int32Array; b: Int32Array; rest: Float64Array; soft: Float64Array; beat: Float64Array };
  eyes: Eye[];
  trunk: number; // how many rings the trunk has
  size: number;
  pace: number;
  afloat: boolean;
};

const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix = (a: V, x: number, b: V, y: number): V => [a[0] * x + b[0] * y, a[1] * x + b[1] * y, a[2] * x + b[2] * y];
const unit = (a: V): V => mix(a, 1 / Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]), a, 0);
const pitch = ({ r, u, f }: Frame, a: number): Frame => ({ r, u: mix(u, cos(a), f, -sin(a)), f: mix(f, cos(a), u, sin(a)) });
const yaw = ({ r, u, f }: Frame, a: number): Frame => ({ u, r: mix(r, cos(a), f, -sin(a)), f: mix(f, cos(a), r, sin(a)) });

/** Between two points of a list of them. */
const apart = (p: Float64Array, i: number, j: number): number => Math.sqrt((p[i * 3]! - p[j * 3]!) ** 2 + (p[i * 3 + 1]! - p[j * 3 + 1]!) ** 2 + (p[i * 3 + 2]! - p[j * 3 + 2]!) ** 2);

/** The corners of a ring, as where they are across it and up it. */
const CORNERS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
const SKIN = 5e-6; // how softly flesh gives
const TIP = 0.03;
const STOUT = { water: 0.3, land: 0.45 }; // legs have to carry what fins do not
const HARDEST = 0.42; // no muscle shortens or stretches more than this

/** How thick a part is at `s`, from 0 at its start to 1 at its end. */
const thick = (p: Part, s: number, trunk: boolean): number => {
  const body = 1 + (p.taper - 1) * s + p.bulge * 4 * s * (1 - s) * (0.6 + 0.4 * p.taper);
  const ribs = p.ribs > 2 ? 1 + p.ribbing * cos(s * p.ribs * 6.2832) : 1;
  const round = trunk ? Math.min(1, 0.55 + s * 4) : 1; // a head is rounder than a cut
  return Math.max(TIP, p.radius * body * ribs * round);
};

export function grow(k: Creature): Body {
  const at: V[] = [];
  const rings: Body['rings'] = [];
  const a: number[] = [];
  const b: number[] = [];
  const soft: number[] = [];
  const beat: number[] = []; // four to a spring: the rhythm and its double
  const eyes: Eye[] = [];
  let made = 0;
  const join = (i: number, j: number, give: number, wave: { much: number; when: number }[] = []): void => {
    a.push(i);
    b.push(j);
    soft.push(give);
    let [c1, s1, c2, s2] = [0, 0, 0, 0];
    const whole = wave.reduce((n, w) => n + Math.abs(w.much), 0);
    const held = whole > HARDEST ? HARDEST / whole : 1;
    for (const { much, when } of wave) {
      c1 += much * held * cos(when);
      s1 -= much * held * sin(when);
      c2 += much * held * 0.45 * k.snap * sin(2 * when); // the double makes one half of the beat shorter than the other
      s2 += much * held * 0.45 * k.snap * cos(2 * when);
    }
    beat.push(c1, s1, c2, s2);
  };

  const raise = (p: Part, start: V, frame: Frame, scale: number, late: number, hold: number[], side: number, trunk: boolean): void => {
    const long = p.length * scale;
    const limb = made++;
    const wound = Math.min(1, Math.abs(p.curl) / 9); // what winds needs more rings to stay round
    const n = Math.max(3, Math.min((trunk ? 12 : p.hard ? 4 : 7) + Math.round(wound * (p.hard ? 12 : 9)), Math.round(long / Math.max(0.12, p.radius * scale * 1.3 * (1 - 0.6 * wound))) + 1));
    const first = rings.length;
    let [place, f] = [start, frame];
    const thin = Array.from({ length: n - 1 }, (_, i) => 1 / Math.max(TIP, 1 + (p.taper - 1) * ((i + 1) / (n - 1))));
    const bends = thin.reduce((a, b) => a + b, 0);
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1);
      if (i) {
        const step = long / (n - 1);
        f = yaw(pitch(f, (p.curl * thin[i - 1]!) / bends), (p.veer * side) / (n - 1));
        place = add(place, f.f, step);
      }
      const w = thick(p, s, trunk) * scale;
      const h = Math.max(TIP, w * p.flat);
      const ring = rings.length;
      rings.push({ w, h, before: i ? ring - 1 : -1, limb });
      // the frame inside a thread is wider than the thread: one too slender for its length quivers by itself
      const stout = ((k.afloat ? STOUT.water : STOUT.land) * long) / (n - 1);
      const [wide, tall] = [Math.max(w, stout), Math.max(h, stout)];
      for (const [x, y] of CORNERS) at.push(add(add(place, f.r, x * wide), f.u, y * tall));
      const when = p.turn + late - s * p.waves * 6.2832;
      const narrow = p.hard ? [] : [{ much: p.squeeze - p.reach * 0.5, when }];
      const c = ring * 4;
      for (let x = 0; x < 4; x++) for (let y = x + 1; y < 4; y++) join(c + x, c + y, SKIN, narrow);
      if (i)
        for (let x = 0; x < 4; x++)
          for (let y = 0; y < 4; y++) {
            if (Math.abs(x - y) === 2) continue;
            const across = (CORNERS[x]![0] + CORNERS[y]![0]) / 2;
            const up = (CORNERS[x]![1] + CORNERS[y]![1]) / 2;
            const straight = x === y ? 1 : 0.6;
            join(c - 4 + x, c + y, p.hard ? SKIN / 4 : SKIN, p.hard ? [] : [
              { much: ((p.sway * side * across * wide) / long) * straight, when },
              { much: ((-p.lift * up * tall) / long) * straight, when: when + p.apart },
              { much: p.reach * straight, when },
            ]);
          }
    }
    // the root of a limb is held by the flesh around it
    hold.forEach((h, k) => {
      for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) if (k === 0 || x === y) join(h * 4 + y, first * 4 + x, SKIN);
      if (k === 0) for (let x = 0; x < 4; x++) join(h * 4 + x, (first + 1) * 4 + x, SKIN * 3);
    });
    if (p.eye) eyes.push({ ring: rings.length - 1, size: rings.at(-1)!.w });

    for (const l of p.limbs)
      for (let row = 0; row < l.rows; row++) {
        const s = l.rows === 1 ? l.from : l.from + ((l.to - l.from) * row) / (l.rows - 1);
        const here = first + Math.round(s * (n - 1));
        const beside = here + 1 < first + n ? here + 1 : here - 1;
        const { w, h } = rings[here]!;
        const middle = mix(at[here * 4]!, 0.5, at[here * 4 + 2]!, 0.5);
        // the directions of the ring it grows from
        const r = unit(mix(at[here * 4]!, 1, at[here * 4 + 2]!, -1));
        const u = unit(mix(at[here * 4 + 1]!, 1, at[here * 4 + 3]!, -1));
        const along: V = [u[1] * r[2] - u[2] * r[1], u[2] * r[0] - u[0] * r[2], u[0] * r[1] - u[1] * r[0]];
        for (let i = 0; i < l.around; i++) {
          const pair = l.around === 2;
          const angle = pair ? (i ? 3.14159265 - l.out : l.out) : (i / l.around) * 6.2831853 + l.out;
          const away = mix(r, cos(angle), u, sin(angle));
          const over = mix(r, -sin(angle), u, cos(angle)); // round the parent
          const way = mix(away, cos(l.lean), along, sin(l.lean));
          const back = mix(along, cos(l.lean), away, -sin(l.lean));
          const grown = scale * (1 + ((l.shrink - 1) * row) / Math.max(1, l.rows - 1));
          // a pair stands with its up side up, on both flanks; a ring opens outwards like a flower
          const left = pair && i === 1;
          const f2: Frame = pair ? { f: way, u: left ? mix(over, -1, over, 0) : over, r: left ? back : mix(back, -1, back, 0) } : { f: way, r: over, u: back };
          const root = add(middle, away, 0.55 * Math.min(w / Math.max(Math.abs(cos(angle)), 0.001), h / Math.max(Math.abs(sin(angle)), 0.001)));
          raise(l.part, root, f2, grown, late + row * l.follow + (left ? l.against : 0), [here, beside], pair && left ? -1 : 1, false);
        }
      }
  };
  raise(k.trunk, [0, 0, 0], pitch({ r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, -1] }, -k.poise), 1, 0, [], 1, true);

  const points = new Float64Array(at.flat());
  const rest = Float64Array.from(a, (i, s) => apart(points, i, b[s]!));
  // its size is about its longest side
  const middle = [0, 1, 2].map((k) => points.reduce((sum, v, i) => (i % 3 === k ? sum + v : sum), 0) / (points.length / 3));
  let size = 0;
  for (let i = 0; i < points.length; i += 3) size = Math.max(size, 2 * Math.sqrt((points[i]! - middle[0]!) ** 2 + (points[i + 1]! - middle[1]!) ** 2 + (points[i + 2]! - middle[2]!) ** 2));
  return {
    points, rings, eyes, size, pace: k.pace, afloat: k.afloat,
    trunk: rings.filter((r) => r.limb === 0).length,
    springs: { a: Int32Array.from(a), b: Int32Array.from(b), rest, soft: Float64Array.from(soft), beat: Float64Array.from(beat) },
  };
}
