// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The mind of an animal: one formula for each urge, in the language that images are written in. It moves by all its urges
// together: minds that chose one thing at a time lost every hunter on 45 islands out of 45 (2026-12-29).
// Only exact arithmetic here, as in all that lives on the island.
import type { Chance } from '../creatures/exact';
import { any, kindOf, language, sound, type Thought, WORDS } from '../thought';
import { clamp, nudge } from './genes';

/** What it feels, each from 0 to 1. */
export const SENSES = ['hunger', 'danger', 'prey', 'food', 'company', 'tired', 'age', 'hidden', 'sheltered', 'ripe', 'hurt'] as const;
export type Sense = (typeof SENSES)[number];
/** How much it feels like each thing: 1 is as much as animals do by nature, 0 not at all. */
export const URGES = ['eat', 'hunt', 'flee', 'herd', 'rest'] as const;
export type Urge = (typeof URGES)[number];
/** `used` is how much each sense gets used to what stays the same: at 0 it feels the level, at 1 only what grows. */
export type Mind = { urges: readonly Thought[]; used: readonly number[] };
export type Feeling = Record<Sense, number>;

/** The most words and numbers in one urge. */
export const LONGEST = 15;
const [TOP, KEEN, FORGETS] = [2, 4, 0.07];

/** What everyone comes ashore with: they do as animals do by nature, and get their breath back when nothing is near. */
export const BORN_WITH: Mind = { urges: ['hunger', 1, 1, 1, ['if', ['>', 'danger', 0.1], 0, 'tired']], used: SENSES.map(() => 0) };

/** The formulas of the urges for which an animal has its own, before it ever comes ashore. */
export type Bent = Partial<Record<Urge, Thought>>;
export const natural = (urge: Urge, t: Thought): boolean => kindOf(t) === kindOf(BORN_WITH.urges[URGES.indexOf(urge)]!);
/** What is given as such, if anything of it is. */
export function bent(given: unknown): Bent | undefined {
  if (!given || typeof given !== 'object') return undefined;
  const own = URGES.flatMap((u) => {
    const t = (given as Bent)[u] === undefined ? null : sound((given as Bent)[u], { words: WORDS, hears: HEARD, senses: SENSES, longest: LONGEST, top: TOP });
    return t === null ? [] : [[u, t] as const];
  });
  return own.length ? Object.fromEntries(own) : undefined;
}
/** The mind that one comes ashore with. */
export const arriving = (own?: Bent | null): Mind => (own ? { ...BORN_WITH, urges: URGES.map((u, k) => own[u] ?? BORN_WITH.urges[k]!) } : BORN_WITH);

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

/** What minds are written in: `rising` stands as one word with the sense it listens to. */
const { changed } = language({ words: WORDS, longest: LONGEST, top: TOP, leaf: (c, share) => (share < 0.55 / 0.75 ? any(c, HEARD) : ['rising', any(c, SENSES)]) });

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
