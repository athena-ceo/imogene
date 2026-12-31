// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The formulas that living things carry: for an urge of a mind (`ecosystem/mind.ts`), and for how a body grows
// (`creatures/rules.ts`). One language, with the words of the images; each use says what its formulas may listen to.
// Only exact arithmetic here, as in all that lives on the island.
import type { Chance } from './creatures/exact';
import { clamp, nudge } from './ecosystem/genes';

export type Thought = number | string | readonly [string, ...Thought[]];
type Kind = 'amount' | 'truth';
export type Vocabulary = Record<string, { takes: readonly Kind[]; gives: Kind; is: (...v: number[]) => number }>;
const { min, max } = Math;
/** What thoughts are made of: what each takes and gives. A truth has a degree, and never stands where an amount belongs. */
export const WORDS: Vocabulary = {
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

export const isCall = (t: Thought): t is readonly [string, ...Thought[]] => Array.isArray(t);
export const giving = (t: Thought): Kind => (isCall(t) ? (WORDS[t[0]]?.gives ?? 'amount') : 'amount');
/** What stands as one word with what it listens to: how a sense grows, and a line drawn once and for all. */
const ONE = new Set(['rising', 'line']);
const opens = (t: Thought): t is readonly [string, ...Thought[]] => isCall(t) && !ONE.has(t[0]);
export const long = (t: Thought): number => (opens(t) ? (t.slice(1) as Thought[]).reduce<number>((n, a) => n + long(a), 1) : 1);
/** The way to a part: which argument, then which of its own. */
export type Way = readonly number[];
export const partAt = (t: Thought, way: Way): Thought => way.reduce<Thought>((x, k) => (x as readonly Thought[])[k]!, t);

/** Its numbers as they are shown. */
export const rounded = (t: Thought): Thought => (isCall(t) ? [t[0], ...(t.slice(1) as Thought[]).map(rounded)] : typeof t === 'number' ? Math.round(t * 100) / 100 : t);
/** As it is written, for whoever reads it. */
export const said = (t: Thought): string => (isCall(t) ? `(${t.map(said).join(' ')})` : String(t));

/** Two that differ only by their numbers are of one kind. */
export const kindOf = (t: Thought): string => (isCall(t) ? `(${t.map(kindOf).join(' ')})` : typeof t === 'number' ? '0' : t);

/** The formula that a text says, if it is well formed: `said` the other way round. */
export function heard(text: string): Thought | null {
  const all = text.match(/[()]|[^\s()]+/g) ?? [];
  let at = 0;
  const one = (): Thought | null => {
    const word = all[at++];
    if (word === undefined || word === ')') return null;
    if (word !== '(') return Number.isNaN(Number(word)) ? word : Number(word);
    const parts: Thought[] = [];
    while (all[at] !== ')') {
      const part = one();
      if (part === null) return null;
      parts.push(part);
    }
    at++;
    return typeof parts[0] === 'string' ? (parts as unknown as Thought) : null;
  };
  const t = one();
  return at === all.length ? t : null;
}

/** What the formulas of one use are made of. `senses` are those of which it can be felt how they grow. */
export type Speaks = { words: Vocabulary; hears: readonly string[]; senses?: readonly string[]; longest: number; top: number };
/** What is given as a formula, if it is one, with its numbers in bounds: it may come from Claude, or from a browser. */
export function sound(given: unknown, s: Speaks): Thought | null {
  const { words, hears, senses = [], longest, top } = s;
  const one = (t: unknown, gives: Kind, deep: number): Thought | null => {
    if (typeof t === 'number') return gives === 'amount' && Number.isFinite(t) ? Math.round(min(top, max(0, t)) * 100) / 100 : null;
    if (typeof t === 'string') return gives === 'amount' && hears.includes(t) ? t : null;
    if (!Array.isArray(t) || deep > longest || typeof t[0] !== 'string') return null;
    if (t[0] === 'rising') return gives === 'amount' && t.length === 2 && senses.includes(t[1] as string) ? ['rising', t[1] as string] : null;
    if (!Object.hasOwn(words, t[0])) return null;
    const { takes, gives: own } = words[t[0]]!;
    if (own !== gives || t.length !== takes.length + 1) return null;
    const parts = takes.map((k, i) => one(t[i + 1], k, deep + 1));
    return parts.includes(null) ? null : [t[0], ...(parts as Thought[])];
  };
  const t = one(given, 'amount', 0);
  return t !== null && long(t) <= longest ? t : null;
}

// ---- how thoughts change from parent to child

export const any = <T>(c: Chance, all: readonly T[]): T => all[min(all.length - 1, Math.floor(c() * all.length))]!;
const some = (c: Chance): number => Math.fround(c());
const parts = (t: Thought, at: Way = []): [Way, Thought][] => [[at, t], ...(opens(t) ? (t.slice(1) as Thought[]).flatMap((a, k) => parts(a, [...at, k + 1])) : [])];
const put = (t: Thought, at: Way, y: Thought): Thought => (at.length ? ((t as readonly Thought[]).map((a, k) => (k === at[0] ? put(a, at.slice(1), y) : a)) as unknown as Thought) : y);

const NUMBERS = 0.25; // of the leaves
/** `leaf` is something to listen to, for a share from 0 to 1 that says of which kind; `longest` counts words and numbers, none of which is above `top`. */
type Use = { words: Vocabulary; leaf: (c: Chance, share: number) => Thought; longest: number; top: number };
export function language({ words, leaf, longest, top }: Use): { changed: (t: Thought, c: Chance) => Thought } {
  const that = { amount: Object.keys(words).filter((w) => words[w]!.gives === 'amount'), truth: Object.keys(words).filter((w) => words[w]!.gives === 'truth') };

  function thought(c: Chance, gives: Kind, deep: number): Thought {
    if (gives === 'amount' && (deep <= 0 || c() < 0.55)) {
      const kind = c();
      return kind < NUMBERS ? some(c) : leaf(c, (kind - NUMBERS) / (1 - NUMBERS));
    }
    const word = gives === 'truth' && (deep <= 0 || c() < 0.7) ? '>' : any(c, that[gives]);
    return [word, ...words[word]!.takes.map((k) => thought(c, k, deep - 1))];
  }
  /** One place becomes something else: a number moves, a part goes, or a part grows around what was there. */
  function changed(t: Thought, c: Chance): Thought {
    const [at, x] = any(c, parts(t));
    const gives = giving(x);
    const chance = c();
    let y: Thought;
    if (typeof x === 'number' && chance < 0.6) y = Math.fround(clamp(x + nudge(c) * 0.4, 0, top));
    else if (opens(x) && chance < 0.45) y = any(c, [...(x.slice(1) as Thought[]).filter((a) => giving(a) === gives), ...(gives === 'truth' ? [thought(c, gives, 0)] : [])]);
    else if (chance < 0.8) {
      const word = any(c, that[gives]);
      const { takes } = words[word]!;
      const room = takes.flatMap((k, i) => (k === gives ? [i] : []));
      const here = room.length ? any(c, room) : -1;
      y = [word, ...takes.map((k, i) => (i === here ? x : thought(c, k, 0)))];
    } else y = thought(c, gives, 1);
    const made = put(t, at, y);
    return long(made) > longest ? t : made;
  }
  return { changed };
}
