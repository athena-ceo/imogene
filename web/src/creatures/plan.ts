// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The body plan: the layout that a whole family shares. It says what each limb is, and which of them go together. How long,
// how thick and how curled they are is not in it. Nothing here draws or simulates.
import type { Chance } from './exact';
import type { Limb, Part, Place, Trait } from './genes';

export const PLANS = ['backbone', 'jointed', 'tentacled', 'bell', 'star', 'worm'] as const;
export type Plan = (typeof PLANS)[number];
export const LIMBS = ['leg', 'fin', 'wing', 'arm', 'feeler', 'spine', 'shell', 'eye', 'neck', 'head', 'tail'] as const;
/** What a limb is, whatever its shape becomes. A horn is a spine, and an ear feels. */
export type LimbKind = (typeof LIMBS)[number];

type Bounds = readonly [number, number];
/** Between what a limb stays while it is what it is. */
const STAYS: Partial<Record<LimbKind, { part?: Partial<Record<Trait, Bounds>>; place?: Partial<Record<Place, Bounds>> }>> = {
  leg: { part: { length: [0.4, 3.2], flat: [0.4, 1.8] }, place: { out: [-1.5, 0.6] } }, // no leg grows higher than this on its side
  fin: { part: { length: [0.4, 3.2], flat: [0.22, 0.6] } },
  wing: { part: { length: [0.4, 3.2], flat: [0.22, 0.6] }, place: { out: [-0.3, 1.3] } },
  neck: { place: { from: [0, 0.2], out: [0.8, 1.5] } },
  head: { place: { from: [0.8, 1] } },
  tail: { place: { from: [0.8, 1] } },
};
export function stays(l: Limb): void {
  const { part, place } = STAYS[l.kind!] ?? {};
  for (const [n, [low, high]] of Object.entries(part ?? {}) as [Trait, Bounds][]) l.part[n] = Math.min(high, Math.max(low, l.part[n]));
  for (const [n, [low, high]] of Object.entries(place ?? {}) as [Place, Bounds][]) l[n] = Math.min(high, Math.max(low, l[n]));
}

const CARRIES = new Set<LimbKind>(['leg', 'fin', 'wing', 'arm']);
/** Whether it is one of those that move an animal about: a pair of them, or a row of pairs. */
const moves = (l: Limb): boolean => CARRIES.has(l.kind!) && l.around === 2;
const FRONT = 0.15;

/** What a limb seems to be, for one that nobody named: written by Claude, drawn by chance, or older than plans. Those that
 * grow on it are known already. */
function seems(l: Limb, onTrunk: boolean, afloat: boolean): LimbKind {
  const { part: p, around, rows, from } = l;
  if (p.eye) return 'eye';
  if (around === 1 && p.limbs.some((x) => x.kind === 'head')) return 'neck';
  if (around === 1 && p.limbs.some((x) => x.kind === 'eye')) return 'head';
  if (p.hard) return around === 1 && rows === 1 && onTrunk ? 'shell' : 'spine';
  if (around > 2) return 'arm';
  if (around === 1) return onTrunk && from >= 0.8 ? 'tail' : 'feeler';
  if (!onTrunk || p.length < 0.4) return 'feeler';
  if (p.flat < 0.4) return afloat || l.out <= 0.2 ? 'fin' : 'wing';
  if (rows === 1 && from < FRONT && l.lean < -0.5) return p.joints || p.radius >= 0.1 ? 'arm' : 'feeler';
  return l.out <= 0.6 ? 'leg' : 'feeler';
}
/** Gives every limb its kind, unless it has one that it can be. */
export function named(p: Part, afloat: boolean, onTrunk = true): void {
  for (const l of p.limbs) {
    named(l.part, afloat, false);
    if (!LIMBS.includes(l.kind!) || (l.kind === 'eye') !== l.part.eye) l.kind = seems(l, onTrunk, afloat);
  }
}
const pairs = (trunk: Part): number => trunk.limbs.reduce((n, l) => n + (moves(l) ? l.rows : 0), 0);
/** The plan that a body follows, as far as one can see. */
export function follows(trunk: Part): Plan {
  const has = (...kinds: LimbKind[]): boolean => trunk.limbs.some((l) => kinds.includes(l.kind!));
  const rings = trunk.limbs.filter((l) => l.around > 2);
  if (rings.length && !pairs(trunk)) return has('eye', 'head', 'neck') ? 'tentacled' : rings.length === 1 && rings[0]!.around === 5 ? 'star' : 'bell';
  if (has('neck', 'head')) return 'backbone';
  if (has('shell') && !has('leg')) return 'tentacled';
  if (!pairs(trunk) || trunk.limbs.some((l) => l.kind === 'fin' && l.rows > 2)) return 'worm';
  return pairs(trunk) > 2 ? 'jointed' : 'backbone';
}

// ---- how a plan changes, now and then

const HALF = 0.5;
/** Where a place on a trunk may move to: a front limb stays in the front half. */
export const within = (was: number, now: number): number => (was <= HALF ? Math.min(HALF, now) : Math.max(HALF + 0.01, now));
/** Whether a limb belongs to one half of the body. */
export const held = moves;

const TURN = 6.283185307179586;
const later = (p: Part, by: number): void => {
  p.turn = (((p.turn + by) % TURN) + TURN) % TURN;
  for (const l of p.limbs) later(l.part, by);
};
const larger = (p: Part, by: number): void => {
  p.length *= by;
  p.radius *= by;
  for (const l of p.limbs) larger(l.part, by);
};
/** The same body, with each pair of limbs that move it on its own: the front ones can then change without the others. */
export function parted(trunk: Part): void {
  trunk.limbs = trunk.limbs.flatMap((l) => {
    if (!moves(l) || l.rows < 2) return [l];
    return Array.from({ length: l.rows }, (_, row): Limb => {
      const own = structuredClone(l);
      delete own.rules;
      const back = row / (l.rows - 1);
      larger(own.part, 1 + (l.shrink - 1) * back);
      later(own.part, row * l.follow);
      const from = l.from + (l.to - l.from) * back;
      return { ...own, from, to: from, rows: 1, shrink: 1, follow: 0 };
    });
  });
}

const [LEAST, MOST_ROWS] = [2, 7];
const STUBBY = 2.5; // a part no longer than this, for its thickness, loses no more of its length
/** One segment more, or one less, somewhere: whatever sits on the segments of a many-legged body goes with them, and in one
 * with a backbone a vertebra is about as long as it is thick. */
export function segmented(trunk: Part, plan: Plan, c: Chance): void {
  const more = c() < 0.5 ? 1 : -1;
  const ways: (() => void)[] = [];
  const rows = (n: number, whole: boolean) => (): void => {
    const now = Math.min(MOST_ROWS, Math.max(LEAST, n + more));
    for (const l of trunk.limbs) if (l.rows === n && !(plan === 'backbone' && moves(l))) l.rows = now;
    if (whole) trunk.length *= now / n;
  };
  for (const n of new Set(trunk.limbs.filter((l) => l.rows > 1 && !(plan === 'backbone' && moves(l))).map((l) => l.rows))) ways.push(rows(n, plan !== 'backbone'));
  if (plan === 'backbone') for (const p of [trunk, ...trunk.limbs.filter((l) => l.kind === 'neck' || l.kind === 'tail').map((l) => l.part)]) ways.push(() => void (p.length += more > 0 || p.length > STUBBY * p.radius ? more * p.radius : 0));
  if (ways.length) ways[Math.floor(c() * ways.length)]!();
}

/** What a limb becomes when it is put to another use. The bones stay: a wing is an arm, made broad. */
const USES: Record<'leg' | 'fin' | 'wing' | 'arm', (l: Limb) => void> = {
  leg: (l) => (Object.assign(l.part, { flat: 1, joints: 1, curl: 0, bend: 0.2 }), Object.assign(l, { out: -1.1, lean: 0 })),
  fin: (l) => (Object.assign(l.part, { flat: 0.3, joints: 0, curl: 0, bulge: 0.4 }), (l.part.radius *= 1.3), Object.assign(l, { out: -0.05, lean: 0.7 })),
  wing: (l) => (Object.assign(l.part, { flat: 0.3, joints: 0, curl: 0, bulge: 0.4 }), (l.part.radius *= 1.3), Object.assign(l, { out: 0.3, lean: 0.8 })),
  arm: (l) => (Object.assign(l.part, { flat: 1, joints: 1, bend: 1.2, length: l.part.length * 0.5 }), Object.assign(l, { out: -0.6, lean: -0.6 })),
};
/** The front pair of a backbone animal, put to another use, as in whales and in bats. */
export function reused(trunk: Part, c: Chance): void {
  parted(trunk);
  const [front, behind] = trunk.limbs.filter(moves).sort((a, b) => a.from - b.from);
  if (!front || !behind) return; // on its only pair it stands
  const other = (Object.keys(USES) as (keyof typeof USES)[]).filter((k) => k !== front.kind);
  front.kind = other[Math.floor(c() * other.length)]!;
  USES[front.kind](front);
}

/** Which part of a body a limb belongs to, for two that are crossed: each part comes whole from one of them. */
type Region = 'head' | 'front' | 'hind' | 'limbs' | 'back' | 'tail';
const REGION: Record<Exclude<LimbKind, 'leg' | 'fin' | 'wing' | 'arm'>, Region> = { neck: 'head', head: 'head', eye: 'head', feeler: 'head', spine: 'back', shell: 'back', tail: 'tail' };
function regions(trunk: Part, plan: Plan): [Region, Limb][] {
  const last = trunk.limbs.filter(moves).sort((a, b) => a.from - b.from).at(-1);
  return trunk.limbs.map((l) => [CARRIES.has(l.kind!) ? (plan !== 'backbone' ? (plan === 'jointed' && l.kind === 'wing' ? 'back' : 'limbs') : l === last ? 'hind' : 'front') : REGION[l.kind as keyof typeof REGION], l]);
}
const legsOf = (all: [Region, Limb][]): number => all.filter(([, l]) => l.kind === 'leg').length;
/** The limbs of a child of two with the same plan, region by region: neck for neck, front limbs for front limbs. These are as
 * long as the ones whose place they take, so that both ends stand as high. Between two that stand on different legs, all the
 * limbs that carry it come from one. */
export function crossed(a: Part, b: Part, plan: Plan, c: Chance): Limb[] {
  if (plan === 'backbone') for (const p of [a, b]) parted(p);
  const [mine, theirs] = [regions(a, plan), regions(b, plan)];
  const from = new Map([...new Set([...mine, ...theirs].map(([r]) => r))].map((r) => [r, c() < 0.5 ? mine : theirs]));
  const matched = legsOf(mine) === legsOf(theirs);
  if (from.has('hind') && !matched) from.set('front', from.get('hind')!);
  // in the order of the first: a child that takes all from it is laid out as it is
  return [...from].flatMap(([region, whose]) => {
    const own = whose.filter(([r]) => r === region).map(([, l]) => l);
    const before = mine.find(([r]) => r === region)?.[1];
    if (matched && whose === theirs && before && from.get(region === 'front' ? 'hind' : 'front') === mine) for (const l of own) if (l.kind === 'leg' && before.kind === 'leg') larger(l.part, before.part.length / l.part.length);
    return own;
  });
}
