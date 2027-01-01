// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// From genes to a body at rest: rows of rings along each part, held by springs, some of which are muscles.
import { cos, sin } from './exact';
import type { Thought } from '../thought';
import type { Creature, Part } from './genes';
import { outlined, seated } from './rules';

type V = [number, number, number];
/** Three directions: to the right, up, and along the part. */
type Frame = { r: V; u: V; f: V };
/** `on` is the ring its stalk grows from. */
export type Eye = { ring: number; on: number; size: number };
/** `rings` holds, for each: its half width, its half height, the ring before it on its part, or -1, the ring of another part it grows from, or -1, and how much thicker its skin is there than the part it is of, as at a knee. */
export type Body = {
  /** Four points to a ring: right, up, left, down. */
  points: Float64Array;
  rings: { w: number; h: number; before: number; on: number; limb: number; knob: number }[];
  /** Two points, the length between them at rest, how soft it is, and what the rhythm does to it. */
  springs: { a: Int32Array; b: Int32Array; rest: Float64Array; soft: Float64Array; beat: Float64Array; shut: Float64Array; wing: Uint8Array };
  eyes: Eye[];
  /** The last ring of each leg. */
  feet: number[];
  /** Whether it has the belly of a snake: long, and without legs. */
  scales: boolean;
  trunk: number; // how many rings the trunk has
  living: number; // how many rings have springs: those after them are hair, which is carried
  size: number;
  pace: number;
  balance: number;
  afloat: boolean;
  bed?: boolean;
  /** Where its points are as it stands on the ground, if it flies: wings folded, and legs down. */
  perched?: Float64Array;
  /** What it flies with, if it does: each ring that has a surface for the air, and how much of it. */
  wings: { ring: number; area: number }[];
  flap: number; // how often its wings beat in a second
  trim: number;
  /** Whether it swims upwards, as a bell does, and sinks between its beats. */
  rises: boolean;
  sacs: boolean; // whether what is thick in it is full of air
  /** Whether it swims by the water that it squeezes out of its body. */
  jets: boolean;
  /** Its arms, if they are many around a mouth: for each spring of theirs, which one it is in, how far along, how it bends
   * the arm outwards and sideways, and how much it is stretched when the arm is held out behind. */
  arms: { spring: number; arm: number; along: number; out: number; side: number; trail: number }[];
  /** Whether its mouth is beneath it: that of a jellyfish, or of a starfish. */
  under: boolean;
};

const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix = (a: V, x: number, b: V, y: number): V => [a[0] * x + b[0] * y, a[1] * x + b[1] * y, a[2] * x + b[2] * y];
const unit = (a: V): V => mix(a, 1 / Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]), a, 0);
const pitch = ({ r, u, f }: Frame, a: number): Frame => ({ r, u: mix(u, cos(a), f, -sin(a)), f: mix(f, cos(a), u, sin(a)) });
const yaw = ({ r, u, f }: Frame, a: number): Frame => ({ u, r: mix(r, cos(a), f, -sin(a)), f: mix(f, cos(a), r, sin(a)) });

/** Turned about its own length, its right side up. */
const roll = ({ r, u, f }: Frame, a: number): Frame => ({ f, r: mix(r, cos(a), u, sin(a)), u: mix(u, cos(a), r, -sin(a)) });
const SAILS = 0.45; // what is no thicker than this, against its width, holds the air
const FINE = 7; // the fewest rings in a long wing, or its end is a corner
const MIDDLE = 0.01; // a limb that grows no further than this from the middle has no other side
const SHOULDER = 0.7; // how much of its beat a wing has from there, the rest from bending
const DRAWN = 0.6; // radians at each of two joints, by which legs are drawn up in flight
/** The end of a wing is round: from here on it narrows as an ellipse does. */
const ROUNDS = 0.6;
const rounded = (s: number): number => (s <= ROUNDS ? 1 : Math.sqrt(Math.max(0.05, 1 - ((s - ROUNDS) / (1 - ROUNDS)) ** 2 * 0.95)));
const broad = (p: Part): boolean => p.radius > 0.28 * p.length;

const downy = (p: Part, scale: number): boolean => !p.eye && !p.limbs.length && p.radius * scale < HAIR.thick && p.length * scale < HAIR.long;

/** Between two points of a list of them. */
const apart = (p: Float64Array, i: number, j: number): number => Math.sqrt((p[i * 3]! - p[j * 3]!) ** 2 + (p[i * 3 + 1]! - p[j * 3 + 1]!) ** 2 + (p[i * 3 + 2]! - p[j * 3 + 2]!) ** 2);

/** The corners of a ring, as where they are across it and up it. */
const CORNERS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
const FLESH = 5e-6; // how softly it gives
const BONE = 5e-7; // how softly a leg does, whoever's it is
const BONES = 0.9; // how much less of it, in one with a spine
const SLENDER = 18; // how many times as long as it is thick a body is that needs more rings to wind along
const slender = (p: Part): boolean => p.length > SLENDER * p.radius;
const TIP = 0.03;
const STOUT = { water: 0.3, land: 0.45, air: 0.6 }; // legs have to carry what fins do not
/** Where the joints of a part are along it: a foot is shorter than a shin. */
const JOINTS = [[], [0.5], [0.42, 0.76], [0.32, 0.62, 0.84]] as const;
const REACHES = 0.35; // a leg comes down at least this near to the ground, of the way from its root
const KNOB = 1.22; // a knee and a foot, against the leg
const SHIN = 0.84; // and what is between them
const HAIR = { thick: 0.045, long: 0.6 }; // what is under both, in metres, and is no leg, is carried and has no weight
const PAST = 0.15; // how far a knee may go past straight, in radians
const GATHERS = 2; // lengths of an arm, from its root, that bring it in line with the body
const HARDEST = 0.42; // no muscle shortens or stretches more than this

/** How thick a part is at `s`, from 0 at its start to 1 at its end. */
const thick = (p: Part, s: number, trunk: boolean, outline: Thought | undefined): number => {
  const body = 1 + (p.taper - 1) * s + p.bulge * 4 * s * (1 - s) * (0.6 + 0.4 * p.taper);
  const ribs = p.ribs > 2 ? 1 + p.ribbing * cos(s * p.ribs * 6.2832) : 1;
  const round = trunk ? Math.min(1, 0.55 + s * 4) : 1; // a head is rounder than a cut
  const own = trunk && outline !== undefined ? outlined(outline, s) : 1;
  return Math.max(TIP, p.radius * body * ribs * round * own);
};

/** A body, whose legs are known by where they reach: on land, what comes down to the ground has bones in it, and hair that
 * does not goes where the ring it grows from goes. A thread is given the weight of a limb, or it would quiver, so a coat
 * would be too heavy to walk in. */
export function grow(k: Creature): Body {
  if (!k.air) return land(k);
  // one that flies has two ways to hold itself: wings open and legs drawn up, or the other way round
  const shut = build(k, undefined, true);
  const legs = standing(shut);
  const open = build(k, legs);
  const down = build(k, legs, true);
  return { ...open, perched: down.points, springs: { ...open.springs, shut: down.springs.rest } };
}

function land(k: Creature): Body {
  const soft = build(k);
  return k.afloat ? soft : build(k, standing(soft));
}

/** Which limbs come down to the ground. */
function standing(soft: Body): Set<number> {
  const { rings, points, wings } = soft;
  const sails = new Set(wings.map(({ ring }) => rings[ring]!.limb));
  const low = (ring: number): number => Math.min(...[1, 4, 7, 10].map((i) => points[ring * 12 + i]!));
  const floor = rings.reduce((least, { limb }, i) => (sails.has(limb) ? least : Math.min(least, low(i))), Infinity);
  const legs = new Set<number>();
  rings.forEach(({ limb }, tip) => {
    if (!limb || sails.has(limb) || rings[tip + 1]?.limb === limb) return;
    const root = rings.findIndex((o) => o.limb === limb);
    if (low(tip) - floor < REACHES * (low(root) - floor)) legs.add(limb);
  });
  return legs;
}

function build(k: Creature, known?: ReadonlySet<number>, perched = false): Body {
  const legs = known ?? new Set<number>();
  const SKIN = FLESH * (1 - BONES * k.balance);
  const at: V[] = [];
  const rings: Body['rings'] = [];
  const a: number[] = [];
  const b: number[] = [];
  const soft: number[] = [];
  const beat: number[] = []; // four to a spring: the rhythm and its double
  const eyes: Eye[] = [];
  const hair: (() => void)[] = [];
  let made = 0;
  let carried = false;
  const jets = k.plan === 'tentacled' && k.afloat;
  const arms: Body['arms'] = [];
  const wings: Body['wings'] = [];
  const wing: number[] = [];
  let flaps = 0; // whether what is made now is moved by the beat of the wings
  const join = (i: number, j: number, give: number, wave: { much: number; when: number }[] = []): void => {
    if (carried) return;
    a.push(i);
    b.push(j);
    wing.push(flaps);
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

  const rises = k.plan === 'bell';
  /** How a wing or a leg is turned at each of its first two joints, when it is drawn in. */
  const held = (f: Frame, side: number, folds: boolean, leg: boolean, p: Part): Frame => {
    if (leg && !perched) return yaw(f, -DRAWN * side);
    if (!folds || p.length < 0.5) return f;
    if (k.plan === 'jointed') return broad(p) ? pitch(f, 0.55) : yaw(f, -0.5 * side);
    return yaw(roll(f, -0.2 * side), -0.72 * side);
  };
  const raise = (p: Part, start: V, frame: Frame, scale: number, late: number, hold: number[], side: number, limb: number, splay = -1): void => {
    const trunk = limb === 0;
    const long = p.length * scale;
    const leg = legs.has(limb) && !p.hard;
    const sail = !!k.air && !trunk && !leg && !p.hard && p.flat < SAILS;
    const folds = sail && perched && !rises && Math.abs(start[0]) > MIDDLE; // a tail stays as it is
    flaps = !k.air || leg ? 0 : sail ? 1 : 2;
    const give = leg || sail ? BONE : SKIN;
    const wound = Math.min(1, Math.abs(p.curl) / 9); // what winds needs more rings to stay round
    const n = Math.max(p.joints ? 5 + p.joints : sail && !broad(p) ? FINE : 3, Math.min((trunk ? (slender(p) ? 20 : 12) : p.hard ? 4 : 7) + Math.round(wound * (p.hard ? 12 : 9)), Math.round(long / Math.max(0.12, p.radius * scale * 1.3 * (1 - 0.6 * wound))) + 1));
    const first = rings.length;
    let [place, f] = [start, frame];
    const thin = Array.from({ length: n - 1 }, (_, i) => 1 / Math.max(TIP, 1 + (p.taper - 1) * ((i + 1) / (n - 1))));
    const bends = thin.reduce((a, b) => a + b, 0);
    const knees = new Map(JOINTS[p.joints]!.map((s, j) => [Math.round(s * (n - 1)), j % 2 ? -p.bend : p.bend]));
    /** What moves a leg: its hip, which swings it, and its knees, which fold to lift the foot. One without knees is lifted whole. */
    const hinge = (i: number, across: number, up: number, straight: number, wide: number, tall: number, step: number): { much: number; when: number }[] => {
      const swing = p.turn + late;
      if (i === 1) return [{ much: ((p.sway * side * across * wide) / step) * straight, when: swing }, { much: knees.size ? 0 : ((-p.lift * up * tall) / step) * straight, when: swing + p.apart }];
      const knee = knees.get(i - 1);
      if (!knee) return [];
      const fold = Math.min(Math.abs(p.lift), Math.abs(knee) + PAST) * Math.sign(knee);
      return [{ much: ((-fold * side * across * wide) / step) * straight, when: swing + p.apart }];
    };
    /** What moves a wing: the shoulder, which beats; its length, which bends a little after it; and what turns it about that length. */
    const flap = (i: number, x: number, y: number, across: number, up: number, straight: number, wide: number, tall: number, step: number, n: number): { much: number; when: number }[] => {
      const s = (i - 1) / (n - 1);
      const when = p.turn + late - s * p.waves * 6.2832;
      const turns = (CORNERS[x]![0] * CORNERS[y]![1] - CORNERS[x]![1] * CORNERS[y]![0]) * ((wide * tall * (p.twist ?? 0)) / (n - 1) / (step * step + wide * wide + tall * tall));
      return [
        { much: ((-p.lift * up * tall) / step) * straight * (i === 1 ? SHOULDER : (1 - SHOULDER) / (n - 2)), when },
        { much: ((p.sway * side * across * wide) / step) * straight * (i === 1 ? 0.3 : 0), when: when + p.apart },
        { much: -turns * side, when: when + p.apart },
      ];
    };
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1);
      if (i) {
        const step = (long / (n - 1)) * (folds ? 0.62 : 1);
        if (k.air && i < 3) f = held(f, side, folds, leg, p);
        f = yaw(f, (knees.get(i - 1) ?? 0) * side);
        f = yaw(pitch(f, (p.curl * thin[i - 1]!) / bends), (p.veer * side) / (n - 1));
        place = add(place, f.f, step);
      }
      const w = thick(p, s, trunk, k.outline) * scale * (sail ? rounded(s) : 1) * (folds && !broad(p) && i ? 0.6 : 1);
      const h = Math.max(TIP, w * p.flat);
      const ring = rings.length;
      rings.push({ w, h, before: i ? ring - 1 : -1, on: i ? -1 : (hold[0] ?? -1), limb, knob: !leg || !knees.size || !i ? 1 : knees.has(i) || i === n - 1 ? KNOB : SHIN });
      // the frame inside a thread is wider than the thread: one too slender for its length quivers by itself
      const stout = ((k.afloat ? STOUT.water : sail ? STOUT.air : STOUT.land) * long) / (n - 1);
      const [wide, tall] = [Math.max(w, stout), Math.max(h, stout)];
      for (const [x, y] of CORNERS) at.push(add(add(place, f.r, x * wide), f.u, y * tall));
      const when = p.turn + late - s * p.waves * 6.2832;
      if (sail && i) wings.push({ ring, area: (2 * w * long) / (n - 1) });
      const narrow = p.hard || leg || sail ? [] : [{ much: p.squeeze - p.reach * 0.5, when }];
      const c = ring * 4;
      for (let x = 0; x < 4; x++) for (let y = x + 1; y < 4; y++) join(c + x, c + y, give, narrow);
      if (i)
        for (let x = 0; x < 4; x++)
          for (let y = 0; y < 4; y++) {
            if (Math.abs(x - y) === 2) continue;
            const across = (CORNERS[x]![0] + CORNERS[y]![0]) / 2;
            const up = (CORNERS[x]![1] + CORNERS[y]![1]) / 2;
            const straight = x === y ? 1 : 0.6;
            if (splay >= 0) {
              // born with its arms open, it needs them straight and side by side to swim: the first two lengths bring them in
              const inwards = (p.curl * thin[i - 1]!) / bends + (i <= GATHERS ? splay / GATHERS : 0);
              const [out, across1] = [((-up * tall) / (long / (n - 1))) * straight, ((across * wide) / (long / (n - 1))) * straight];
              // its muscles are for feeling about: what drives it is its jet
              arms.push({ spring: a.length, arm: limb, along: i / (n - 1), out: out * p.lift, side: across1 * p.sway, trail: Math.max(-HARDEST, Math.min(HARDEST, -out * inwards)) });
            }
            join(c - 4 + x, c + y, p.hard ? SKIN * 2 : give, p.hard || splay >= 0 ? [] : sail ? flap(i, x, y, across, up, straight, wide, tall, long / (n - 1), n) : leg ? hinge(i, across, up, straight, wide, tall, long / (n - 1)) : [
              { much: ((p.sway * side * across * wide) / long) * straight, when },
              { much: ((-p.lift * up * tall) / long) * straight, when: when + p.apart },
              { much: p.reach * straight, when },
            ]);
          }
    }
    // the root of a limb is held by the flesh around it
    hold.forEach((h, k) => {
      for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) if (k === 0 || x === y) join(h * 4 + y, first * 4 + x, SKIN);
      if (k === 0 && !(leg && knees.size) && !sail) for (let x = 0; x < 4; x++) join(h * 4 + x, (first + 1) * 4 + x, SKIN * 3);
    });
    if (p.eye) eyes.push({ ring: rings.length - 1, on: hold[0] ?? 0, size: rings.at(-1)!.w });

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
          const { part, out, lean } = seated(l, row, i);
          const angle = pair ? (i ? 3.14159265 - out : out) : (i / l.around) * 6.2831853 + out;
          const away = mix(r, cos(angle), u, sin(angle));
          const over = mix(r, -sin(angle), u, cos(angle)); // round the parent
          const way = mix(away, cos(lean), along, sin(lean));
          const back = mix(along, cos(lean), away, -sin(lean));
          const grown = scale * (1 + ((l.shrink - 1) * row) / Math.max(1, l.rows - 1));
          // a pair stands with its up side up, on both flanks; a ring opens outwards like a flower
          const left = pair && i === 1;
          const f2: Frame = pair ? { f: way, u: left ? mix(over, -1, over, 0) : over, r: left ? back : mix(back, -1, back, 0) } : { f: way, r: over, u: back };
          const root = add(middle, away, 0.55 * Math.min(w / Math.max(Math.abs(cos(angle)), 0.001), h / Math.max(Math.abs(sin(angle)), 0.001)));
          const number = made++;
          const sprout = (): void => raise(part, root, f2, grown, late + row * l.follow + (left ? l.against : 0), [here, beside], left ? -1 : 1, number, jets && l.around > 2 ? Math.max(0, 1.571 + lean) : -1);
          if (known && !known.has(number) && downy(part, grown)) hair.push(sprout);
          else sprout();
        }
      }
  };
  raise(k.trunk, [0, 0, 0], pitch({ r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, -1] }, -k.poise), 1, 0, [], 1, made++);
  const living = rings.length;
  carried = true;
  for (const sprout of hair) sprout();

  const points = new Float64Array(at.flat());
  const rest = Float64Array.from(a, (i, s) => apart(points, i, b[s]!));
  // its size is about its longest side
  const middle = [0, 1, 2].map((k) => points.reduce((sum, v, i) => (i % 3 === k ? sum + v : sum), 0) / (points.length / 3));
  let size = 0;
  for (let i = 0; i < points.length; i += 3) size = Math.max(size, 2 * Math.sqrt((points[i]! - middle[0]!) ** 2 + (points[i + 1]! - middle[1]!) ** 2 + (points[i + 2]! - middle[2]!) ** 2));
  return {
    points, rings, eyes, size, scales: !k.afloat && !legs.size && slender(k.trunk), feet: rings.flatMap(({ limb }, i) => (legs.has(limb) && rings[i + 1]?.limb !== limb ? [i] : [])), pace: k.pace, balance: k.balance, afloat: k.afloat, bed: k.bed, wings, flap: k.air?.beat ?? 0, trim: k.air?.trim ?? 0, sacs: !!k.air && k.plan === 'jointed', rises: k.air ? k.plan === 'bell' : k.afloat && k.poise > 1.2, jets, arms, under: k.plan === 'bell' || (k.plan === 'star' && !k.afloat),
    trunk: rings.filter((r) => r.limb === 0).length, living,
    springs: { a: Int32Array.from(a), b: Int32Array.from(b), rest, soft: Float64Array.from(soft), beat: Float64Array.from(beat), shut: rest, wing: Uint8Array.from(wing) },
  };
}
