// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Creatures as Claude reads and writes them: with what is as usual left out. What it wrote is data, brought here within the
// ranges of the genes.
import type { Thought } from '../thought';
import { type Creature, type Limb, type Part, make } from './genes';
import type { LimbKind, Plan } from './plan';
import type { Rules } from './rules';

const { limbs: _, ...plain } = make.part({});
const { part: __, ...placed } = make.limb({}, make.part({}));
/** What a part and its place are when nothing is said of them. */
export const USUAL: Record<string, unknown> = { ...plain, ...placed };
/** As short as Claude is asked to write it. */
export const short = <T>(genes: T): T => JSON.parse(JSON.stringify(genes, (k, v: unknown) => ((k in USUAL && v === USUAL[k]) || (k === 'limbs' && !(v as unknown[]).length) ? undefined : v))) as T;

type Loose = Record<string, unknown>;
const DEEPEST = 5;
const number = (v: unknown, usual: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : usual);
const numbers = (o: unknown): Record<string, number> => Object.fromEntries(Object.entries((o ?? {}) as Loose).filter((e): e is [string, number] => typeof e[1] === 'number' && Number.isFinite(e[1])));

function part(o: Loose, depth = 0): Part {
  const limbs = depth < DEEPEST && Array.isArray(o.limbs) ? (o.limbs as Loose[]).filter((l) => l?.part && typeof l.part === 'object') : [];
  const grown = limbs.map((l): Limb => make.limb({ ...(typeof l.from === 'number' && { to: l.from }), ...numbers(l), kind: l.kind as LimbKind }, part(l.part as Loose, depth + 1))).map((l, i): Limb => (limbs[i]!.rules ? { ...l, rules: limbs[i]!.rules as Rules } : l)); // what is no rule is left out when all is settled
  return make.part({ ...numbers(o), eye: o.eye === true, hard: o.hard === true, limbs: grown });
}

/** The creature that some genes describe, whatever is missing or beyond measure in them. */
export const read = (o: Loose, skin: number): Creature =>
  make.settle({ // a trunk's rule is asked for beside it, and is as often written inside it
    plan: o.plan as Plan, trunk: part((o.trunk ?? {}) as Loose), mouth: { wide: 0.5, round: 0, bite: 0, ...numbers(o.mouth) }, skin, afloat: false, // land comes first
    poise: number(o.poise, 0), pace: number(o.pace, 0.8), snap: number(o.snap, 0.3), balance: number(o.balance, 0), grain: number(o.grain, 1.4), pupil: number(o.pupil, 0), outline: (o.outline ?? (o.trunk as Loose | undefined)?.outline) as Thought,
  });
