// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The mind of an animal: one formula for each urge, in the language that images are written in. It moves by all its urges
// together: minds that chose one thing at a time lost every hunter on 45 islands out of 45 (2026-12-29).
// Only exact arithmetic here, as in all that lives on the island.
import type { Chance } from '../creatures/exact';
import { clamp, nudge } from './genes';

/** What it feels, each from 0 to 1. */
export const SENSES = ['hunger', 'danger', 'prey', 'food', 'company', 'tired', 'age', 'hidden', 'sheltered', 'ripe', 'hurt'] as const;
export type Sense = (typeof SENSES)[number];
/** How much it feels like each thing: 1 is as much as animals do by nature, 0 not at all. */
export const URGES = ['eat', 'hunt', 'flee', 'herd', 'rest'] as const;
export type Urge = (typeof URGES)[number];
export type Thought = number | string | readonly [string, ...Thought[]];
/** `used` is how much each sense gets used to what stays the same: at 0 it feels the level, at 1 only what grows. */
export type Mind = { urges: readonly Thought[]; used: readonly number[] };
export type Feeling = Record<Sense, number>;

type Kind = 'amount' | 'truth';
const { min, max } = Math;
/** What thoughts are made of: what each takes and gives. A truth has a degree, and never stands where an amount belongs. */
export const WORDS: Record<string, { takes: readonly Kind[]; gives: Kind; is: (...v: number[]) => number }> = {
  add: { takes: ['amount', 'amount'], gives: 'amount', is: (a, b) => a! + b! },
  less: { takes: ['amount', 'amount'], gives: 'amount', is: (a, b) => max(0, a! - b!) },
  mul: { takes: ['amount', 'amount'], gives: 'amount', is: (a, b) => a! * b! },
  max: { takes: ['amount', 'amount'], gives: 'amount', is: (a, b) => max(a!, b!) },
  min: { takes: ['amount', 'amount'], gives: 'amount', is: (a, b) => min(a!, b!) },
  if: { takes: ['truth', 'amount', 'amount'], gives: 'amount', is: (t, a, b) => t! * a! + (1 - t!) * b! },
  '>': { takes: ['amount', 'amount'], gives: 'truth', is: (a, b) => clamp(0.5 + 4 * (a! - b!)) },
  and: { takes: ['truth', 'truth'], gives: 'truth', is: (a, b) => min(a!, b!) },
  or: { takes: ['truth', 'truth'], gives: 'truth', is: (a, b) => max(a!, b!) },
  not: { takes: ['truth'], gives: 'truth', is: (a) => 1 - a! },
};
const GIVING = { amount: Object.keys(WORDS).filter((w) => WORDS[w]!.gives === 'amount'), truth: Object.keys(WORDS).filter((w) => WORDS[w]!.gives === 'truth') };
/** The most words and numbers in one urge. */
export const LONGEST = 15;
const [TOP, KEEN, FORGETS] = [2, 4, 0.07];

/** What everyone comes ashore with: they do as animals do by nature, and get their breath back when nothing is near. */
export const BORN_WITH: Mind = { urges: ['hunger', 1, 1, 1, ['if', ['>', 'danger', 0.1], 0, 'tired']], used: SENSES.map(() => 0) };

export const isCall = (t: Thought): t is readonly [string, ...Thought[]] => Array.isArray(t);
export const giving = (t: Thought): Kind => (isCall(t) ? (WORDS[t[0]]?.gives ?? 'amount') : 'amount');
export const long = (t: Thought): number => (isCall(t) && t[0] !== 'rising' ? (t.slice(1) as Thought[]).reduce<number>((n, a) => n + long(a), 1) : 1);

/** All that a thought can listen to: what is felt, and how strong each urge was the moment before. */
export const HEARD: readonly (Sense | Urge)[] = [...SENSES, ...URGES];
const AT = Object.fromEntries(HEARD.map((s, k) => [s, k])) as Record<string, number>;
/** What it feels at a moment: how strong is all that it can listen to, and what grows in each sense. */
export type Thinking = { felt: readonly number[]; rising: readonly number[] };
type Worth = (felt: readonly number[], rising: readonly number[]) => number;
/** Made ready once for each thought: kin share theirs, and think thousands of times. */
const ready = new WeakMap<readonly unknown[], Worth>();
function worth(t: Thought): Worth {
  if (typeof t === 'number') return () => t;
  if (typeof t === 'string') {
    const k = AT[t]!;
    return (felt) => felt[k]!;
  }
  let own = ready.get(t);
  if (!own) {
    if (t[0] === 'rising') {
      const k = AT[t[1] as string]!;
      own = (_, rising) => rising[k]!;
    } else {
      const { is } = WORDS[t[0]]!;
      const [a, b, c] = (t.slice(1) as Thought[]).map(worth);
      own = c ? (f, r) => is(a!(f, r), b!(f, r), c(f, r)) : b ? (f, r) => is(a!(f, r), b(f, r)) : (f, r) => is(a!(f, r));
    }
    ready.set(t, own);
  }
  return own;
}

const [felt, rising]: [number[], number[]] = [HEARD.map(() => 0), SENSES.map(() => 0)]; // of the one that thinks now
/** How strong each urge is, in the order of `URGES`. `memory` is what each sense has got used to, then
 * the urges of the moment before. It is empty at first: nothing is felt to grow then, and nothing was wanted. */
export function moved(mind: Mind, now: Feeling, memory: number[]): number[] {
  for (let k = 0; k < SENSES.length; k++) {
    const x = now[SENSES[k]!];
    const before = memory[k] ?? x;
    memory[k] = before + FORGETS * (x - before);
    rising[k] = clamp(KEEN * (x - before));
    felt[k] = x + mind.used[k]! * (rising[k]! - x);
  }
  const MANY = SENSES.length;
  for (let k = 0; k < URGES.length; k++) felt[MANY + k] = memory[MANY + k] ?? 0;
  const urges = mind.urges.map((t) => clamp(worth(t)(felt, rising), 0, TOP));
  for (let k = 0; k < URGES.length; k++) memory[MANY + k] = urges[k]!;
  return urges;
}

/** What the last one that thought felt, for whoever watches. */
export const lately = (): Thinking => ({ felt: [...felt], rising: [...rising] });
/** How strong a thought, or a part of one, is at a moment. */
export const strength = (t: Thought, now: Thinking): number => worth(t)(now.felt, now.rising);

// ---- how minds change from parent to child

const any = <T>(c: Chance, all: readonly T[]): T => all[min(all.length - 1, Math.floor(c() * all.length))]!;
const some = (c: Chance): number => Math.fround(c());

function thought(c: Chance, gives: Kind, deep: number): Thought {
  if (gives === 'amount' && (deep <= 0 || c() < 0.55)) {
    const kind = c();
    return kind < 0.25 ? some(c) : kind < 0.8 ? any(c, HEARD) : ['rising', any(c, SENSES)];
  }
  const word = gives === 'truth' && (deep <= 0 || c() < 0.7) ? '>' : any(c, GIVING[gives]);
  return [word, ...WORDS[word]!.takes.map((k) => thought(c, k, deep - 1))];
}

type Path = readonly number[];
const parts = (t: Thought, at: Path = []): [Path, Thought][] => [[at, t], ...(isCall(t) && t[0] !== 'rising' ? (t.slice(1) as Thought[]).flatMap((a, k) => parts(a, [...at, k + 1])) : [])];
const put = (t: Thought, at: Path, y: Thought): Thought => (at.length ? ((t as readonly Thought[]).map((a, k) => (k === at[0] ? put(a, at.slice(1), y) : a)) as unknown as Thought) : y);

/** One place of one urge becomes something else: a number moves, a part goes, or a part grows around what was there. */
function changed(t: Thought, c: Chance): Thought {
  const [at, x] = any(c, parts(t));
  const gives = giving(x);
  const chance = c();
  let y: Thought;
  if (typeof x === 'number' && chance < 0.6) y = Math.fround(clamp(x + nudge(c) * 0.4, 0, TOP));
  else if (isCall(x) && x[0] !== 'rising' && chance < 0.45) y = any(c, [...(x.slice(1) as Thought[]).filter((a) => giving(a) === gives), ...(gives === 'truth' ? [thought(c, gives, 0)] : [])]);
  else if (chance < 0.8) {
    const word = any(c, GIVING[gives]);
    const { takes } = WORDS[word]!;
    const room = takes.flatMap((k, i) => (k === gives ? [i] : []));
    const here = room.length ? any(c, room) : -1;
    y = [word, ...takes.map((k, i) => (i === here ? x : thought(c, k, 0)))];
  } else y = thought(c, gives, 1);
  const made = put(t, at, y);
  return long(made) > LONGEST ? t : made;
}

/** A child thinks as one parent does or the other, urge by urge and sense by sense, and now and then differently. */
export function taught(a: Mind, b: Mind | null, c: Chance, often: number, far: number): Mind {
  const urges = a.urges.map((t, k) => {
    const own = b && c() < 0.5 ? b.urges[k]! : t;
    return c() < often ? changed(own, c) : own;
  });
  const used = a.used.map((v, k) => {
    const own = b && c() < 0.5 ? b.used[k]! : v;
    return c() < often ? Math.fround(clamp(own + nudge(c) * 2 * far)) : own;
  });
  return { urges, used };
}

/** Its numbers as they are shown. */
export const rounded = (t: Thought): Thought => (isCall(t) ? [t[0], ...(t.slice(1) as Thought[]).map(rounded)] : typeof t === 'number' ? Math.round(t * 100) / 100 : t);
/** As it is written, for whoever reads it. */
export const said = (t: Thought): string => (isCall(t) ? `(${t.map(said).join(' ')})` : String(t));
