// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What a creature inherits: a body, a movement and a skin. Nothing here draws or simulates.
import { type Bent, bent, URGES } from '../ecosystem/mind';
import { any, said, type Thought } from '../thought';
import type { Chance } from './exact';
import { crossed, follows, held, type LimbKind, named, type Plan, PLANS, reused, segmented, stays, within as inItsHalf } from './plan';
import { altered, anyRule, begun, between as apart, DECIDES, type Decides, type Rules, settled, settledRules } from './rules';

/** Every number a part can carry, with its range and how far one mutation usually moves it. One table, so that chance,
 * mutation and what is written of a creature cannot disagree. */
export const NUMBERS = {
  length: [0.08, 3.2, 0.25],
  radius: [0.035, 0.6, 0.05],
  taper: [0.05, 1.1, 0.15], // how thick the end is, against the start
  bulge: [-0.4, 1.1, 0.2], // how much thicker the middle is
  flat: [0.22, 4.5, 0.2], // its height against its width
  ribs: [0, 14, 2],
  ribbing: [0, 0.3, 0.06],
  curl: [-14, 14, 0.8], // how far it bends up from start to end, in radians: tighter where it is thinner, as a shell grows
  veer: [-1.2, 1.2, 0.3], // the same, sideways
  joints: [0, 3, 0.3], // knees and hocks, where a part bends all at once
  bend: [-2.6, 2.6, 0.25], // how far at the first of them, in radians, the others going back and forth
  // the muscles: how far each wave bends, thins or shortens the part
  sway: [-6, 6, 0.4],
  lift: [-2.2, 2.2, 0.4],
  squeeze: [-0.35, 0.35, 0.08],
  reach: [-0.4, 0.4, 0.08],
  waves: [-2.2, 2.2, 0.35], // how many waves travel along it at once
  turn: [0, 6.28, 0.7], // when in the rhythm it begins
  apart: [0, 6.28, 0.7], // the time between bending and lifting
} as const;
export type Trait = keyof typeof NUMBERS;

export const PLACES = {
  from: [0, 1, 0.1], // where along its parent the first row grows, and the last
  to: [0, 1, 0.1],
  rows: [1, 7, 1.2],
  around: [1, 10, 1.2], // how many in a ring; a pair when there are two
  out: [-1.5, 1.5, 0.3], // how high on the side a pair grows
  lean: [-1.45, 1.45, 0.3], // towards the end of its parent, or its start
  shrink: [0.35, 1.3, 0.15], // the last row against the first
  follow: [-3.14, 3.14, 0.6], // the time between one row and the next
  against: [0, 3.14, 1], // the time between the two sides
} as const;
export type Place = keyof typeof PLACES;

/** What is `hard`, as a shell is, has no muscle. In one that flies, `twist` is how far each beat turns a wing about its own length, in radians from root to tip. */
export type Part = Record<Trait, number> & { eye: boolean; hard: boolean; twist?: number; limbs: Limb[] };
/** `kind` is what it is, which its body plan decides (`plan.ts`): one that is only being written may not say. `rules` say how those of a row, or of a ring, are not all alike (`rules.ts`). */
export type Limb = Record<Place, number> & { part: Part; kind?: LimbKind; rules?: Rules };
/** `wide` is how far back it goes, `round` whether it is a slit or a ring, and `bite` what is in it, from the flat teeth of
 * one who grazes to the points of one who hunts. */
const MOUTH = { wide: [0, 1, 0.2], round: [0, 1, 0.15], bite: [0, 1, 0.2] } as const;
export type Mouth = Record<keyof typeof MOUTH, number>;
/** For one that flies: how often its wings beat in a second, and how far its nose is up, in radians. */
const TWIST = [-1.4, 1.4, 0.2] as const;
const AIR = { beat: [0.5, 7, 0.25], trim: [-0.2, 0.6, 0.06] } as const;
export type Air = Record<keyof typeof AIR, number>;
/** `plan` is the layout it shares with its family, `pace` is in beats a second, `poise` how far it stands up from lying flat, in radians, `snap` how sudden each beat is, `balance` how firmly it keeps itself upright, as those with a spine do, `afloat` whether it lives in open water, `air` how it flies if it does,
 * `pupil` which of its kinds an eye has (`drawn.ts`), `outline` the rule of how thick its trunk is along it, if it has one, and `mind` the behaviours it has of its own: it
 * does as all animals do in the rest. */
export type Creature = { plan: Plan; trunk: Part; mouth: Mouth; poise: number; pace: number; snap: number; balance: number; afloat: boolean; bed?: boolean; air?: Air; skin: number; grain: number; pupil: number; outline?: Thought; mind?: Bent };
/** Where creatures live. Those of one have no young with those of another, and only those of the land live on an island. */
export type Element = 'land' | 'sea' | 'air';
export const livesIn = (k: Pick<Creature, 'afloat' | 'bed' | 'air'>): Element => (k.afloat || k.bed ? 'sea' : k.air ? 'air' : 'land');

/** What is inherited but the skin, which is an image and is kept as one. */
export type Genes = Omit<Creature, 'skin'>;
export const genesOf = ({ skin: _, ...genes }: Creature): Genes => genes;
const sorted = (_: string, v: unknown): unknown => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v);
/** Whether two have the same genes, in whatever order these were written: a database keeps its own. */
export const same = (a: Genes, b: Genes): boolean => JSON.stringify(a, sorted) === JSON.stringify(b, sorted);

const PUPILS = 3;
const WHOLE = { poise: [-1.571, 1.571, 0.25], pace: [0.25, 1.5, 0.15], snap: [0, 1, 0.25], balance: [0, 1, 0.15], grain: [0.35, 3, 0.3], pupil: [0, PUPILS - 1, 0] } as const; // a pupil changes all at once, as a skin does
const MOST = 30; // parts in one creature, or it is slow to live and unpleasant to look at

type Range = readonly [number, number, number];
const within = ([low, high]: Range, v: number): number => Math.min(high, Math.max(low, v));
const COUNTED = new Set(['ribs', 'rows', 'around', 'joints', 'pupil']);
const tidy = (name: string, range: Range, v: number): number => (COUNTED.has(name) ? Math.round(within(range, v)) : Math.round(within(range, v) * 1000) / 1000);
const between = (c: Chance, low: number, high: number): number => low + (high - low) * c();
/** Mostly small, sometimes large. */
export const nudge = (c: Chance): number => (c() + c() + c() - 1.5) * 1.6;

const part = (some: Partial<Part>): Part => ({
  length: 1, radius: 0.15, taper: 0.4, bulge: 0.2, flat: 1, ribs: 0, ribbing: 0, curl: 0, veer: 0, joints: 0, bend: 0,
  sway: 0, lift: 0, squeeze: 0, reach: 0, waves: 0, turn: 0, apart: 1.57, eye: false, hard: false, limbs: [], ...some,
});
const limb = (some: Partial<Omit<Limb, 'part'>>, p: Part): Limb => ({ from: 0.5, to: 0.5, rows: 1, around: 2, out: 0, lean: 0, shrink: 1, follow: 0, against: 0, ...some, part: p });
export const make = { part, limb, settle: (k: Unplanned): Creature => settle(k) };

/** The limbs it may stand on, those in front first. */
export const legs = (k: Creature): Limb[] => k.trunk.limbs.filter((l) => l.kind === 'leg').sort((a, b) => a.from - b.from);

/** How many parts it will have once grown. */
export const count = (p: Part): number => 1 + p.limbs.reduce((n, l) => n + l.rows * l.around * count(l.part), 0);

const eyes = (c: Chance, radius: number): Limb =>
  limb({ from: 0.05, to: 0.05, out: between(c, 0.4, 1), lean: between(c, -0.9, 0) }, part({ length: c() < 0.4 ? between(c, 0.3, 0.7) : 0.15, radius: radius * between(c, 0.25, 0.4), taper: 0.9, bulge: 0, eye: true, sway: 0.15 }));

const muscles = (c: Chance, much = 1): Partial<Part> => ({
  sway: c() < 0.6 ? between(c, -1.4, 1.4) * much : 0,
  lift: c() < 0.6 ? between(c, -1.4, 1.4) * much : 0,
  squeeze: c() < 0.4 ? between(c, -0.25, 0.25) * much : 0,
  reach: c() < 0.4 ? between(c, -0.3, 0.3) * much : 0,
  waves: between(c, -1.5, 1.5),
  turn: between(c, 0, 6.28),
  apart: between(c, 0, 6.28),
});

/** A creature by chance. It is only a beginning: most cannot move, which is for the trial to say. */
export function random(c: Chance, skins: number): Creature {
  const afloat = c() < 0.5;
  const long = c() < 0.6;
  const radius = long ? between(c, 0.14, 0.34) : between(c, 0.25, 0.5);
  const trunk = part({
    length: long ? between(c, 1.4, 3) : between(c, 0.5, 1.1), radius, taper: between(c, 0.1, 0.8), bulge: between(c, 0, 0.7), flat: between(c, 0.5, 1.2),
    curl: c() < 0.25 ? between(c, -2.5, 2.5) : 0, ribs: c() < 0.5 ? between(c, 4, 14) : 0, ribbing: between(c, 0.05, 0.2), ...muscles(c, 0.7),
  });
  const kinds = 1 + Math.floor(c() * 2.6);
  for (let k = 0; k < kinds; k++) {
    const ring = c() < 0.3;
    const from = between(c, 0.05, 0.9);
    trunk.limbs.push(
      limb(
        { from, to: Math.min(1, from + between(c, 0, 0.8)), rows: ring ? 1 : 1 + c() * 5, around: ring ? 4 + c() * 5 : 2, out: afloat ? between(c, -1, 1) : between(c, -0.9, 0.1), lean: between(c, -1, 1.1), shrink: between(c, 0.6, 1.1), follow: between(c, -1.6, 1.6), against: c() < 0.5 ? 0 : 3.14 },
        part({ length: between(c, 0.4, 1.4), radius: radius * between(c, 0.22, 0.5), taper: between(c, 0.1, 0.7), bulge: between(c, -0.2, 0.5), flat: between(c, 0.3, 1.2), curl: c() < 0.6 ? between(c, -2, 2) : between(c, -5, 5), ...muscles(c) }),
      ),
    );
  }
  if (c() < 0.7) trunk.limbs.push(eyes(c, radius));
  return settle({ trunk, mouth: { wide: c(), round: c() < 0.2 ? 1 : 0, bite: c() }, poise: c() < 0.3 ? between(c, -1.57, 1.57) : 0, pace: between(c, 0.4, 1.2), snap: c(), balance: 0, afloat, skin: Math.floor(c() * skins), grain: between(c, 0.8, 2.2), pupil: Math.floor(c() * PUPILS) });
}

const parts = (p: Part, depth = 0): { p: Part; depth: number }[] => [{ p, depth }, ...p.limbs.flatMap((l) => parts(l.part, depth + 1))];
const limbs = (p: Part): Limb[] => p.limbs.flatMap((l) => [l, ...limbs(l.part)]);
/** The limbs that the air can push on. */
const sails = (p: Part): Limb[] => p.limbs.filter((l) => l.kind === 'wing' || l.kind === 'tail');
const copy = <T>(v: T): T => structuredClone(v);

type Unplanned = Omit<Creature, 'plan'> & { plan?: Plan };
/** Every value within its range, and no more parts than a creature can carry. */
function settle(given: Unplanned): Creature {
  const k = given as Creature;
  named(k.trunk, k.afloat);
  if (!PLANS.includes(k.plan)) k.plan = follows(k.trunk);
  for (const { p } of parts(k.trunk)) for (const [n, r] of Object.entries(NUMBERS) as [Trait, Range][]) p[n] = tidy(n, r, p[n]);
  for (const l of limbs(k.trunk)) for (const [n, r] of Object.entries(PLACES) as [Place, Range][]) l[n] = tidy(n, r, l[n]);
  for (const l of limbs(k.trunk)) stays(l);
  for (const [n, r] of Object.entries(WHOLE) as [keyof typeof WHOLE, Range][]) k[n] = tidy(n, r, k[n]);
  for (const [n, r] of Object.entries(MOUTH) as [keyof Mouth, Range][]) k.mouth[n] = tidy(n, r, k.mouth[n]);
  if (k.air) {
    for (const [n, r] of Object.entries(AIR) as [keyof Air, Range][]) k.air[n] = tidy(n, r, k.air[n]);
    for (const l of sails(k.trunk)) l.part.twist = tidy('twist', TWIST, l.part.twist ?? 0);
  }
  while (count(k.trunk) > MOST) {
    const [widest] = limbs(k.trunk).sort((a, b) => b.rows * b.around * count(b.part) - a.rows * a.around * count(a.part));
    if (widest!.rows > 1) widest!.rows--;
    else if (widest!.around > 2) widest!.around--;
    else if (widest!.part.limbs.length) widest!.part.limbs.pop();
    else for (const { p } of parts(k.trunk)) p.limbs = p.limbs.filter((l) => l !== widest);
  }
  for (const l of limbs(k.trunk)) {
    const rules = settledRules(l.rules, l);
    if (rules) l.rules = rules;
    else delete l.rules;
  }
  const outline = settled('trunk', k.outline, null);
  if (outline === undefined) delete k.outline;
  else k.outline = outline;
  const mind = bent(k.mind);
  if (mind) k.mind = mind;
  else delete k.mind;
  return k;
}

const [BEGINS, CHANGES, ENDS] = [0.35, 0.6, 0.1]; // how often a rule does, at the most surprising
const [SEGMENTS, EXTRAS, USES] = [0.3, 0.15, 0.03]; // and how often a plan does: another symmetry never comes at a birth
const LAID = new Set<string>(['rows', 'around']); // how many there are is for the plan to say
const MOVEMENT = new Set<string>(['sway', 'lift', 'squeeze', 'reach', 'waves', 'turn', 'apart', 'follow', 'against', 'pace', 'snap']);

/** The genes of one that may be older than body plans. */
export const planned = (genes: Genes): Genes => (genes.plan ? genes : genesOf(settle({ ...copy(genes), skin: 0 })));

/** One child of one parent. `much` goes from 0, stay close, to 1, surprise me. A body can be kept as it is while its
 * movement varies, as the form of an image can. */
export function mutate(parent: Creature, c: Chance, skins: number, much = 0.4, body: 'kept' | 'free' = 'free'): Creature {
  const k = copy(parent);
  const free = (n: string): boolean => body === 'free' || MOVEMENT.has(n);
  const often = 0.06 + 0.22 * much;
  const far = 0.5 + much;
  for (const { p } of parts(k.trunk)) for (const [n, [, , step]] of Object.entries(NUMBERS) as [Trait, Range][]) if (c() < often && free(n)) p[n] += nudge(c) * step * far;
  const halves = k.trunk.limbs.filter(held).map((l) => ({ l, from: l.from, to: l.to }));
  for (const l of limbs(k.trunk)) for (const [n, [, , step]] of Object.entries(PLACES) as [Place, Range][]) if (!LAID.has(n) && c() < often && free(n)) l[n] += nudge(c) * step * far;
  for (const { l, from, to } of halves) [l.from, l.to] = [inItsHalf(from, l.from), inItsHalf(to, l.to)];
  for (const [n, [, , step]] of Object.entries(WHOLE) as [keyof typeof WHOLE, Range][]) if (c() < often && free(n)) k[n] += nudge(c) * step * far;
  if (k.air) {
    for (const [n, [, , step]] of Object.entries(AIR) as [keyof Air, Range][]) if (c() < 2 * often) k.air[n] += nudge(c) * step * far;
    for (const l of sails(k.trunk)) if (c() < often) l.part.twist! += nudge(c) * TWIST[2] * far;
  }
  if (body === 'kept') return settle(k);
  if (c() < 0.35 * much) k.skin = Math.floor(c() * skins);
  if (c() < 0.45 * much) k.pupil = Math.floor(c() * PUPILS);
  if (c() < SEGMENTS * much) segmented(k.trunk, k.plan, c);
  if (c() < EXTRAS * much) extra(k, c);
  if (k.plan === 'backbone' && c() < USES * much) reused(k.trunk, c);
  for (const [n, [, , step]] of Object.entries(MOUTH) as [keyof Mouth, Range][]) if (c() < 2 * often) k.mouth[n] += nudge(c) * step * far;
  ruled(k, c, much);
  return settle(k);
}

/** Horns, spines or feelers that come or go: a part has one of each at most. In a jointed body wings are one more of these,
 * and its legs stay. */
function extra(k: Creature, c: Chance): void {
  const head = parts(k.trunk).find(({ p }) => p !== k.trunk && !p.eye && p.limbs.some((l) => l.part.eye))?.p;
  const at = head && c() < 0.5 ? head : k.trunk;
  const kind = any(c, at === k.trunk && k.plan === 'jointed' ? (['spine', 'feeler', 'wing'] as const) : (['spine', 'feeler'] as const));
  const has = at.limbs.filter((l) => l.kind === kind);
  if (has.length) return void at.limbs.splice(at.limbs.indexOf(any(c, has)), 1);
  if (kind === 'spine' && at.limbs.some((l) => l.kind === 'shell')) return;
  const [r, front] = [at.radius, { from: 0.08, to: 0.08, lean: between(c, -0.9, -0.3) }];
  const crest = { from: 0.15, to: 0.8, rows: between(c, 3, 6), around: c() < 0.6 ? 1 : 2, lean: between(c, -0.2, 0.6), shrink: between(c, 0.6, 1) };
  const made = {
    spine: () => (at === head ? limb({ ...front, out: between(c, 0.6, 1.3) }, part({ length: between(c, 1.5, 4) * r, radius: r * 0.4, curl: between(c, -1, 1.5), hard: true })) : limb({ ...crest, out: crest.around === 1 ? 1.5 : between(c, 0.8, 1.3) }, part({ length: between(c, 1, 3) * r, radius: r * 0.3, taper: 0.15, curl: between(c, -0.5, 0.8), hard: true }))),
    feeler: () => limb({ ...front, out: between(c, 0.1, 0.8) }, part({ length: between(c, 2, 4) * r, radius: r * 0.18, curl: between(c, -1, 1.5), sway: 0.4, waves: 0.4 })),
    wing: () => limb({ from: 0.3, to: 0.3, out: 0.7, lean: 0.8 }, part({ length: between(c, 0.6, 1.4), radius: Math.max(0.12, r * 0.5), taper: 0.6, bulge: 0.4, flat: 0.25, lift: 0.4 })),
  }[kind]();
  at.limbs.push({ ...made, kind });
  if (count(k.trunk) > MOST) at.limbs.pop();
}

/** Rules begin, change and are lost. */
function ruled(k: Creature, c: Chance, much: number): void {
  const [begins, changes, ends] = [BEGINS * much, CHANGES * much, ENDS * much];
  for (const l of limbs(k.trunk)) {
    if (l.part.eye || l.rows * (l.around === 2 ? 1 : l.around) < 2) continue;
    const rules: Rules = {};
    for (const [n, t] of Object.entries(l.rules ?? {}) as [Decides, Thought][]) if (c() >= ends) rules[n] = c() < changes ? altered(t, c, l) : t;
    if (c() < begins) {
      const n = anyRule(c);
      rules[n] ??= begun(n, c, l);
    }
    l.rules = rules;
  }
  if (k.outline !== undefined) k.outline = c() < ends ? undefined : c() < changes ? altered(k.outline, c, null) : k.outline;
  else if (c() < begins) k.outline = begun('trunk', c, null);
}

/** One child of two. Those of one plan give it their regions, each whole from either, and the numbers of their trunks. Of two
 * plans it has the first one, whole, with the colours and the tempo of the other: half of each would be neither. */
export function mate(a: Creature, b: Creature, c: Chance): Creature {
  const k = copy(a);
  if (a.plan === b.plan) {
    k.trunk.limbs = crossed(k.trunk, copy(b.trunk), k.plan, c);
    for (const n of Object.keys(NUMBERS) as Trait[]) if (c() < 0.35) k.trunk[n] = b.trunk[n];
    if (c() < 0.35) k.outline = b.outline;
    for (const n of ['pace', 'snap', 'balance', 'grain', 'skin', 'pupil'] as const) if (c() < 0.5) k[n] = b[n];
  } else for (const n of ['pace', 'snap', 'grain', 'skin', 'pupil'] as const) k[n] = b[n];
  for (const n of Object.keys(MOUTH) as (keyof Mouth)[]) if (c() < 0.5) k.mouth[n] = b.mouth[n];
  if (a.mind || b.mind) k.mind = Object.fromEntries(URGES.map((u) => [u, (c() < 0.5 ? a : b).mind?.[u]]).filter(([, t]) => t !== undefined));
  return settle(k);
}

/** How unlike two creatures are, from 0. */
export function unlike(a: Creature, b: Creature): number {
  const [x, y] = [a, b].map((k) => parts(k.trunk));
  let d = Math.abs(x!.length - y!.length) + (a.skin === b.skin ? 0 : 0.7) + (a.plan === b.plan ? 0 : 2) + Math.abs(a.pace - b.pace);
  for (let i = 0; i < Math.min(x!.length, y!.length); i++)
    for (const [n, [low, high]] of Object.entries(NUMBERS) as [Trait, Range][]) d += (Math.abs(x![i]!.p[n] - y![i]!.p[n]) / (high - low)) * (i ? 0.5 : 1);
  const [l, m] = [limbs(a.trunk), limbs(b.trunk)];
  for (let i = 0; i < Math.min(l.length, m.length); i++) d += Math.abs(l[i]!.rows - m[i]!.rows) * 0.2 + Math.abs(l[i]!.around - m[i]!.around) * 0.2;
  for (let i = 0; i < Math.min(l.length, m.length); i++) if (l[i]!.rules || m[i]!.rules) for (const n of Object.keys(DECIDES) as Decides[]) d += apart(n, l[i]!.rules?.[n], m[i]!.rules?.[n], l[i]!);
  return d + apart('trunk', a.outline, b.outline, null);
}

/** A creature as it would be written in the language of Imogene. Values that change nothing are left out. */
export function written(k: Creature, skin = 'skin'): string {
  const shape: Trait[] = ['length', 'radius', 'taper', 'bulge', 'flat', 'curl', 'veer'];
  const muscle: Trait[] = ['sway', 'lift', 'squeeze', 'reach'];
  const say = (n: string, v: number): string => `(${n} ${Math.round(v * 100) / 100})`;
  const ruling = (rules: Rules | undefined, pad: string): string => Object.entries(rules ?? {}).map(([n, t]) => `(rule ${n} ${said(t)})\n${pad}`).join('');
  const one = (p: Part, pad: string): string => {
    const wave = (p.hard ? [] : muscle).filter((n) => Math.abs(p[n]) > 0.02).map((n) => say(n, p[n]));
    return [
      shape.filter((n) => Math.abs(p[n]) > 0.02).map((n) => say(n, p[n])).join(' '),
      ...(p.ribs > 2 && p.ribbing > 0.02 ? [`(ribs ${p.ribs} ${Math.round(p.ribbing * 100) / 100})`] : []),
      ...(p.eye ? ['(eye)'] : []),
      ...(p.hard ? ['(hard)'] : []),
      ...(p.twist && Math.abs(p.twist) > 0.02 ? [say('twist', p.twist)] : []),
      ...(wave.length ? [`(muscle ${wave.join(' ')} ${say('waves', p.waves)})`] : []),
      ...(p === k.trunk && k.outline !== undefined ? [`(outline ${said(k.outline)})`] : []),
      ...p.limbs.map((l) => `(${l.kind} ${l.around === 2 ? 'pairs' : 'ring'} ${l.around === 2 ? l.rows : l.around}${l.around !== 2 && l.rows > 1 ? ` ${l.rows}` : ''}\n${pad}  ${ruling(l.rules, `${pad}  `)}${one(l.part, `${pad}  `)})`),
    ].join(`\n${pad}`);
  };
  return `(creature\n  (plan ${k.plan})\n  (body\n    ${one(k.trunk, '    ')})\n  (movement (${k.snap > 0.5 ? 'beat' : 'breathe'} ${k.pace} ${k.snap}) ${k.afloat ? '(swims)' : k.air ? `(flies ${say('beat', k.air.beat)} ${say('trim', k.air.trim)})` : '(crawls)'})\n${k.mind ? `  (mind ${Object.entries(k.mind).map(([u, t]) => `(${u} ${said(t)})`).join('\n        ')})\n` : ''}  (skin ${skin}))`;
}
